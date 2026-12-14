import { useMediaQuery } from '@vueuse/core'
import { computed, shallowRef } from 'vue'
import icons from '../assets/icons.json'
import { wallClockToMs } from '../data/days'
import { blocksOf, hourRange, type GirasForDay } from '../data/giras'
import { HOUR, tooltipFooter, tooltipLine } from '../lib/dayChart'
import type { EChartsType } from '../lib/echarts'

/*
  What a departures chart (PDI's Emigración, AVSEC) needs to line the strip of student groups
  above it (GirasStrip) up with its x axis: where the axis runs, and how many hours a block takes.
  And what its tooltip says of the groups at the hovered time.
*/

/**
 * How far in, in px, the x axis starts: room for the y axis' labels and, above them, the legend
 * the strip of student groups puts left of its blocks ("Vuelos", 34px, and 8px before the blocks;
 * see GirasStrip). The same with or without the strip, so the plot keeps its size and place when
 * the process or the day changes.
 */
export const GUTTER = 44

/** The strip's plane (Lucide's plane-takeoff), for the tooltip's HTML, where UIcon can't go. */
const PLANE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${icons.width} ${icons.height}" class="size-3.5 text-primary" aria-hidden="true">${icons.icons['plane-takeoff'].body}</svg>`

/**
 * For a chart drawn on `day` ('YYYY-MM-DD') with the day's student groups: its EChart's `drawn`
 * handler, what the strip reads, and the groups' part of the tooltip.
 */
export function useGirasStrip(day: () => string, giras: () => GirasForDay | undefined) {
	/**
	 * Where the x axis runs, from 00:00 to 24:00, in px from the chart's left and right edges. The
	 * y axes' labels set it (see the chart's `grid`), so it changes with the day, the passengers
	 * switch and the width: the strip reads it after every draw to line its hours up with the
	 * chart's. Undefined until the chart first draws.
	 */
	const axis = shallowRef<{ left: number; right: number; width: number }>()

	function onDrawn(chart: EChartsType) {
		const start = wallClockToMs(`${day()}T00:00:00`)
		const left = chart.convertToPixel({ xAxisIndex: 0 }, start) as number
		const right = chart.convertToPixel({ xAxisIndex: 0 }, start + 24 * HOUR) as number
		if (!Number.isFinite(left) || !Number.isFinite(right)) return
		const next = { left, right: chart.getWidth() - right, width: right - left }
		const now = axis.value
		if (!now || now.left !== next.left || now.right !== next.right || now.width !== next.width) axis.value = next
	}

	// A block of the strip must be wide enough to tap: 40px with a finger, 28px with a mouse, where
	// its button (4px less) has WCAG's 24px minimum, so a 1280px laptop keeps blocks of one hour
	// (29px). WCAG's best is 44px; at 44, a 360px phone's blocks of four hours (40px) would take six,
	// off its axis' labels. Where an hour is narrower, as on phones (10px), a block takes 2, 3, 4 or 6
	// hours, from 00:00, so it still starts on the chart's hour lines.
	const coarsePointer = useMediaQuery('(pointer: coarse)')
	const hoursPerBlock = computed(() => {
		if (!axis.value) return 1
		const hour = axis.value.width / 24
		const narrowest = coarsePointer.value ? 40 : 28
		return [1, 2, 3, 4].find(hours => hours * hour >= narrowest) ?? 6
	})

	/**
	 * The end of the tooltip at `time` (ms, on the x axis): the flights of the strip's block under
	 * it, so the tooltip says what the block above says, with the block's hours (it covers more
	 * than the tooltip's 10 minutes). Nothing when the block has none. Read when the tooltip
	 * opens, so the chart's option doesn't redraw when the blocks change.
	 */
	function tooltip(time: number): string {
		const flights = giras()?.timed ?? []
		if (!flights.length) return ''
		const hours = hoursPerBlock.value
		const hour = Math.floor((time - wallClockToMs(`${day()}T00:00:00`)) / HOUR)
		const block = blocksOf(flights, hours)[Math.floor(Math.min(Math.max(hour, 0), 23) / hours)]
		const count = block.flights.length
		if (!count) return ''
		return tooltipFooter(`${tooltipLine(PLANE, 'Giras de estudio', `${count} ${count === 1 ? 'vuelo' : 'vuelos'}`)}
			<div class="ps-5.5 text-xs text-muted">Bloque horario de presentación ${hourRange(block.start, block.end)}</div>`)
	}

	return { axis, hoursPerBlock, onDrawn, tooltip }
}
