<script setup lang="ts">
import { computed } from 'vue'
import { blocksOf, type GirasForDay } from '../data/giras'
import { summarizeByHour } from '../data/hourly'
import type { GiraRow, PaxRow } from '../data/types'
import GirasHourCell from './GirasHourCell.vue'

const props = defineProps<{
	/** Rows of a single day and tipo, in time order. */
	rows: PaxRow[]
	/** 'YYYY-MM-DD', the rows' day */
	day: string
	/** The day's student groups, on Emigración: a column marks the hours in which they present. */
	giras?: GirasForDay
}>()

const hours = computed(() => summarizeByHour(props.rows))

/**
 * The flights whose groups present in each hour, 00 to 23, as in the chart's strip of blocks.
 * Undefined, and no column, when no group of the day has a time.
 */
const girasByHour = computed(() => {
	const timed = props.giras?.timed ?? []
	return timed.length ? blocksOf(timed, 1).map(block => block.flights) : undefined
})

/** The flights presenting in a row's hour ('HH:00'). */
function flightsAt(hour: string): GiraRow[] {
	return girasByHour.value?.[Number(hour.slice(0, 2))] ?? []
}

const integer = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 })
</script>

<template>
	<section class="flex flex-col" aria-labelledby="hourly-title">
		<div class="mb-3">
			<h3 id="hourly-title" class="text-sm font-semibold text-highlighted">Resumen por hora</h3>
			<p class="text-xs text-muted">
				Pasajeros: total de la hora. Casetas: máximo de la hora.<template v-if="girasByHour"> Giras: vuelos por hora de presentación.</template>
			</p>
		</div>

		<!--
			Wide screens: scrolls inside the height it gets from the parent (thin scrollbar, with
			space reserved so it never covers the numbers, and 8px before it so they don't touch
			it). Phones: the page scrolls, and the sticky header stays at the top of the screen.
		-->
		<!-- tabindex: keyboard users can focus it to scroll it -->
		<div
			tabindex="0"
			role="group"
			aria-labelledby="hourly-title"
			class="min-h-0 flex-1 rounded-xs focus-visible:outline-2 focus-visible:outline-primary lg:overflow-y-auto lg:pr-2 lg:[scrollbar-gutter:stable] lg:[scrollbar-width:thin]"
		>
			<!-- Following USWDS tables: caption, scoped headers, right-aligned tabular numbers, sticky header -->
			<table class="w-full text-sm tabular-nums">
				<caption class="sr-only">
					Resumen por hora: pasajeros totales y máximo de casetas de cada hora<template v-if="girasByHour">, y vuelos de giras de estudio por hora de presentación</template>
				</caption>
				<thead class="sticky top-0 z-10 bg-default">
					<!--
						6px either side of a cell, the same as AVSEC's table, whose headers need it to stay
						on one line beside the Giras column. Bottom-aligned, should one wrap on a narrow phone.
					-->
					<tr class="border-b border-accented text-xs text-muted *:align-bottom">
						<th scope="col" class="py-2 pr-1.5 text-left font-medium">Hora</th>
						<th v-if="girasByHour" scope="col" class="px-1.5 py-2 text-left font-medium">Giras</th>
						<th scope="col" class="px-1.5 py-2 text-right font-medium">Pasajeros</th>
						<th scope="col" class="px-1.5 py-2 text-right font-medium">NPU/PDI</th>
						<th scope="col" class="py-2 pl-1.5 text-right font-medium">Aplanado</th>
					</tr>
				</thead>
				<tbody>
					<tr v-for="row in hours" :key="row.hour" class="border-b border-default last:border-0 even:bg-muted/60">
						<th scope="row" class="py-1.5 pr-1.5 text-left font-normal text-muted">{{ row.hour }}</th>
						<!-- The hour's student groups: a button that opens their list -->
						<GirasHourCell
							v-if="girasByHour"
							:day="day"
							:hour="row.hour"
							:flights="flightsAt(row.hour)"
							:giras="giras"
						/>
						<td class="px-1.5 py-1.5 text-right">{{ integer.format(row.pax) }}</td>
						<td class="px-1.5 py-1.5 text-right">{{ row.pdi_npu }}</td>
						<td class="py-1.5 pl-1.5 text-right font-semibold text-highlighted">{{ row.cap_aplanada }}</td>
					</tr>
				</tbody>
			</table>
		</div>
	</section>
</template>
