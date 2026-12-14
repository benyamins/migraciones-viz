<script setup lang="ts">
import { useDark } from '@vueuse/core'
import type { LineSeriesOption, YAXisComponentOption } from 'echarts'
import { computed, ref } from 'vue'
import { GUTTER, useGirasStrip } from '../composables/useGirasStrip'
import { flattenedMachines, hourOf, machinesFor } from '../data/avsec'
import { formatLongDate, formatTime, wallClockToMs } from '../data/days'
import type { GirasForDay } from '../data/giras'
import type { AvsecRule, PaxRow } from '../data/types'
import { CHART_THEME, type ColorMode } from '../lib/chartTheme'
import { dayAxis, FONT, seriesDot, tooltipLine, tooltipStyle } from '../lib/dayChart'
import type { EChartsOption, TooltipComponentFormatterCallbackParams } from '../lib/echarts'
import EChart from './EChart.vue'
import GirasStrip from './GirasStrip.vue'

const props = defineProps<{
	/** Departure rows of a single day, in time order. */
	rows: PaxRow[]
	/** 'YYYY-MM-DD' */
	day: string
	/** The avsec rules from the data file: the machines, and the top of the left axis. */
	rules: AvsecRule[]
	/** The day's student groups, shown above the chart as on PDI's Emigración (see AvsecDailyView). */
	giras?: GirasForDay
}>()

// Drawn like PDI's chart, in its colors and widths: the passengers as a teal area on the right
// axis, behind the machines of each interval (as PDI's NPU/PDI) and the flattened model (as its
// Modelo aplanado: blue means capacity on every page), both as step lines.
const SERIES = [
	{ id: 'maquinas', name: 'Por intervalo', color: { light: '#6b7c9c', dark: '#8596b6' }, width: 1.5 },
	{ id: 'aplanado', name: 'Modelo aplanado', color: { light: '#003b8d', dark: '#83b6ff' }, width: 3 },
] as const
// `text` is darker than `line` so the axis labels keep 4.5:1 contrast
const PAX = {
	text: { light: '#007a77', dark: '#5eead4' },
	line: { light: '#009d9a', dark: '#2dd4bf' },
	fill: { light: 'rgba(0, 157, 154, 0.14)', dark: 'rgba(45, 212, 191, 0.16)' },
}

// Follows the `dark` class Nuxt UI's color mode toggle puts on <html>.
const isDark = useDark()
const mode = computed<ColorMode>(() => isDark.value ? 'dark' : 'light')

/** Passengers on a second y axis, on by default as on the other pages. */
const showPax = ref(true)

// Where the x axis runs, after every draw, for the strip of student groups (see useGirasStrip),
// and the groups' part of the tooltip
const { axis, hoursPerBlock, onDrawn, tooltip: girasTooltip } = useGirasStrip(() => props.day, () => props.giras)

const integer = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 })

function count(value: unknown, one: string, many: string): string {
	if (typeof value !== 'number') return '–'
	return `${integer.format(value)} ${value === 1 ? one : many}`
}

// ECharts inserts this HTML as-is. It's safe because series names are our own constants;
// escape with echarts.format.encodeHTML if they ever come from the data. As on PDI, the student
// groups of the strip's block under the pointer close it, after a line.
function tooltip(params: TooltipComponentFormatterCallbackParams): string {
	const items = Array.isArray(params) ? params : [params]
	const [time] = items[0].value as [number, number]
	const lines = items.map(item => {
		const [, value] = item.value as [number, number]
		const text = item.seriesId === 'pax' ? count(value, 'pasajero', 'pasajeros') : count(value, 'máquina', 'máquinas')
		return tooltipLine(seriesDot(item.color), item.seriesName, text)
	})
	return `<div class="mb-1 font-semibold text-highlighted">${formatTime(time)}</div>${lines.join('')}${girasTooltip(time)}`
}

// computed: re-runs when the rows, day, color mode or the passengers switch change,
// and EChart.vue's watch then pushes the new object into the chart.
const option = computed<EChartsOption>(() => {
	const theme = CHART_THEME[mode.value]

	const yAxis: YAXisComponentOption[] = [{
		type: 'value',
		name: 'Máquinas',
		min: 0,
		// the most machines the rules give, so the axis stays the same every day
		max: Math.max(1, ...props.rules.map(rule => rule.maquinas)),
		minInterval: 1,
		nameTextStyle: { align: 'left', color: theme.text },
		axisLabel: { color: theme.text },
		splitLine: { lineStyle: { color: theme.grid } },
	}]

	const flattened = flattenedMachines(props.rows, props.rules)
	const values = {
		maquinas: (row: PaxRow) => machinesFor(row.pax, props.rules),
		aplanado: (row: PaxRow) => flattened.get(hourOf(row)) ?? null,
	}
	const series: LineSeriesOption[] = SERIES.map(s => ({
		id: s.id,
		name: s.name,
		type: 'line',
		// each segment's machines hold until the next segment
		step: 'end',
		showSymbol: false,
		color: s.color[mode.value],
		lineStyle: { width: s.width },
		data: props.rows.map(row => [wallClockToMs(row.dt_segmento), values[s.id](row)]),
	}))

	if (showPax.value) {
		yAxis.push({
			type: 'value',
			name: 'Pasajeros',
			position: 'right',
			// USWDS: line charts start at zero, on both axes
			min: 0,
			minInterval: 1,
			// ticks at the same heights as the left axis', so the grid stays one set of lines
			alignTicks: true,
			nameTextStyle: { align: 'right', color: PAX.text[mode.value] },
			axisLabel: { color: PAX.text[mode.value], formatter: (value: number) => integer.format(value) },
			splitLine: { show: false },
		})
		// first in the list: drawn behind the lines and listed first in the tooltip
		series.unshift({
			id: 'pax',
			name: 'Pasajeros',
			type: 'line',
			yAxisIndex: 1,
			step: 'end',
			showSymbol: false,
			color: PAX.line[mode.value],
			lineStyle: { width: 1 },
			areaStyle: { color: PAX.fill[mode.value] },
			data: props.rows.map(row => [wallClockToMs(row.dt_segmento), Math.round(row.pax)]),
		})
	}

	return {
		// x values are wall-clock times read as UTC (see data/days.ts), so format them in UTC too
		useUTC: true,
		aria: {
			enabled: true,
			label: {
				description: `Máquinas AVSEC por intervalo de 10 minutos y del modelo aplanado, salidas, ${formatLongDate(props.day)}.${showPax.value ? ' Con los pasajeros por intervalo en el eje derecho.' : ''}`,
			},
		},
		textStyle: { fontFamily: FONT },
		animationDurationUpdate: 300,
		// As on PDI: the axis starts GUTTER px in, with or without the strip of student groups, or
		// further when the y axis' labels need more room: they stay inside the chart (outerBounds)
		grid: {
			left: GUTTER,
			right: 8,
			top: 32,
			bottom: 0,
			outerBounds: { left: 0, right: 8, top: 32, bottom: 0 },
			outerBoundsContain: 'axisLabel',
		},
		tooltip: { ...tooltipStyle(theme), trigger: 'axis', formatter: tooltip },
		// the same hourly x axis as the other pages' charts
		...dayAxis(props.day, theme),
		yAxis,
		series,
	}
})
</script>

<template>
	<figure>
		<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
			<ul class="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-toned">
				<li v-if="showPax" class="flex items-center gap-2">
					<span
						class="h-3 w-6 rounded-xs"
						:style="{ background: PAX.fill[mode], borderTop: `1px solid ${PAX.line[mode]}` }"
					/>
					Pasajeros (eje derecho)
				</li>
				<li v-for="s in SERIES" :key="s.id" class="flex items-center gap-2">
					<span class="w-6" :style="{ borderTop: `${Math.max(s.width, 2)}px solid ${s.color[mode]}` }" />
					{{ s.name }}
				</li>
			</ul>
			<USwitch v-model="showPax" label="Mostrar pasajeros" size="lg" />
		</div>
		<GirasStrip
			v-if="giras"
			class="mt-5"
			:day="day"
			:giras="giras"
			:hours-per-block="hoursPerBlock"
			:axis="axis"
		/>
		<EChart :option="option" class="mt-3 h-80 sm:h-96" @drawn="onDrawn" />
	</figure>
</template>
