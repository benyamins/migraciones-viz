<script setup lang="ts">
import { computed } from 'vue'
import { blocksOf, hourRange, studentsOf, type GirasForDay } from '../data/giras'
import { summarizeByHour } from '../data/hourly'
import type { GiraRow, PaxRow } from '../data/types'
import GirasPopover from './GirasPopover.vue'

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

/** The button's name for screen readers: its number first (WCAG: the visible text starts the name). */
function girasName(hour: string, flights: GiraRow[]) {
	const students = studentsOf(flights)
	const start = Number(hour.slice(0, 2))
	return `${integer.format(flights.length)} ${flights.length === 1 ? 'vuelo' : 'vuelos'}, ${integer.format(students)} ${students === 1 ? 'estudiante' : 'estudiantes'}, presentación de ${hourRange(start, start + 1).replace('–', ' a ')}`
}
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
					<tr class="border-b border-accented text-xs text-muted">
						<th scope="col" class="py-2 pr-2 text-left font-medium">Hora</th>
						<th v-if="girasByHour" scope="col" class="px-2 py-2 text-left font-medium">Giras</th>
						<th scope="col" class="px-2 py-2 text-right font-medium">Pasajeros</th>
						<th scope="col" class="px-2 py-2 text-right font-medium">NPU/PDI</th>
						<th scope="col" class="py-2 pl-2 text-right font-medium">Aplanado</th>
					</tr>
				</thead>
				<tbody>
					<tr v-for="row in hours" :key="row.hour" class="border-b border-default last:border-0 even:bg-muted/60">
						<th scope="row" class="py-1.5 pr-2 text-left font-normal text-muted">{{ row.hour }}</th>
						<!--
							The hour's student groups: a button like the strip's blocks, that opens the same
							list. 24px tall, so the row keeps its 32px; the whole cell takes the tap (after:).
						-->
						<td v-if="girasByHour" class="relative px-2 py-1">
							<GirasPopover
								v-if="flightsAt(row.hour).length"
								kicker="Presentación"
								:title="hourRange(Number(row.hour.slice(0, 2)), Number(row.hour.slice(0, 2)) + 1)"
								:day="day"
								:timed="flightsAt(row.hour)"
								:horas-antes="giras?.horasAntes"
								:updated-at="giras?.updatedAt"
							>
								<button
									type="button"
									:aria-label="girasName(row.hour, flightsAt(row.hour))"
									class="flex h-6 items-center gap-0.5 rounded-xs bg-default px-1.5 text-sm/4 font-semibold text-primary ring-1 ring-primary/50 ring-inset after:absolute after:inset-0 hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary data-[state=open]:bg-primary data-[state=open]:text-inverted data-[state=open]:ring-primary"
								>
									<UIcon name="i-lucide-plane-takeoff" class="size-3.5 shrink-0" />{{ flightsAt(row.hour).length }}
								</button>
							</GirasPopover>
						</td>
						<td class="px-2 py-1.5 text-right">{{ integer.format(row.pax) }}</td>
						<td class="px-2 py-1.5 text-right">{{ row.pdi_npu }}</td>
						<td class="py-1.5 pl-2 text-right font-semibold text-highlighted">{{ row.cap_aplanada }}</td>
					</tr>
				</tbody>
			</table>
		</div>
	</section>
</template>
