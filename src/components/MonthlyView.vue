<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { pdiDayHref, setSelectedDay } from '../composables/selectedDay'
import { readQuery, writeQuery } from '../composables/urlQuery'
import { defaultDay, formatMonth, formatShortWeekday, formatWeekdayAndDay, groupByDay, nowInChile } from '../data/days'
import { girasByHour, summarizeGiras } from '../data/giras'
import type { GirasData } from '../data/load'
import { monthHighlights, monthsOf, summarizeMonth } from '../data/monthly'
import { windowLabel } from '../data/segments'
import { isTipo, PROCESOS, type PaxRow, type Tipo } from '../data/types'
import { TABS_UI } from '../lib/controls'
import { GIRAS_BADGE, HEAT_LABELS } from '../lib/heat'
import GirasTabMark from './GirasTabMark.vue'
import MonthPicker from './MonthPicker.vue'
import PaxHeatmap from './PaxHeatmap.vue'

const props = defineProps<{
	rows: PaxRow[]
	/** The student groups' flights (undefined when giras.parquet couldn't be loaded). */
	giras?: GirasData
	girasError?: Error
}>()

const byDay = computed(() => groupByDay(props.rows))
const allDays = computed(() => [...byDay.value.keys()].sort())
const months = computed(() => monthsOf(allDays.value))
/** Today, or the latest day when today has no data (see defaultDay) */
const fallbackDay = computed(() => defaultDay(allDays.value))

// Local UI state. The process can come from the URL.
const urlTipo = readQuery('proceso')
const tipo = ref<Tipo>(isTipo(urlTipo) ? urlTipo : 'llegada')

/*
  The page shows a month, but it keeps a day: the one the links to the other pages carry (see
  selectedDay.ts). It's the day a link brought (?fecha=), until the month changes; then the
  month's first day, or today in the current month.
*/
const day = ref('')
const month = computed({
	get: () => day.value.slice(0, 7),
	set: (value: string) => { day.value = firstDayOf(value) },
})

/** A month's first day with data, or today in the current month. */
function firstDayOf(value: string): string {
	if (fallbackDay.value.startsWith(value)) return fallbackDay.value
	return allDays.value.find(d => d.startsWith(value)) ?? fallbackDay.value
}

// Choose the day once the days are known: the URL's month (?mes=, with the URL's day if it's in
// that month), else the URL's day, else today (or the latest day).
watch(allDays, list => {
	if (list.includes(day.value)) return
	const wantedMonth = readQuery('mes')
	const wantedDay = defaultDay(list, readQuery('fecha'))
	day.value = wantedMonth && months.value.includes(wantedMonth) && !wantedDay.startsWith(wantedMonth)
		? firstDayOf(wantedMonth)
		: wantedDay
}, { immediate: true })

watch(day, (newDay, oldDay) => {
	setSelectedDay(newDay, fallbackDay.value)
	// The user's month goes in the URL, but not the default one (as with the day on PDI), and
	// the day a link brought goes out of it: it was in the month that's gone
	if (!oldDay) return
	const newMonth = newDay.slice(0, 7)
	writeQuery({ mes: newMonth === fallbackDay.value.slice(0, 7) ? null : newMonth, fecha: null })
}, { immediate: true })

// Keep the user's process in the URL too
watch(tipo, value => writeQuery({ proceso: value }))

const days = computed(() => summarizeMonth(byDay.value, month.value, tipo.value))

/*
  The cards: the busiest days and 60 minutes, from today on the current month (see
  monthHighlights). The time is read once, like "Hoy" on the pickers and in the table: a reload
  brings it up to date.
*/
const now = nowInChile()
const highlights = computed(() => {
	if (!days.value.length) return undefined
	const todayRows = byDay.value.get(now.day)?.filter(row => row.tipo === tipo.value) ?? []
	return monthHighlights(days.value, now, todayRows)
})

/**
 * The table bolds the cards' first 60 minutes, except today's when they're the ones still ahead:
 * the table shows the whole day's
 */
const tablePeakDay = computed(() => {
	const top = highlights.value?.peaks[0]
	if (!top) return undefined
	return days.value.find(summary => summary.day === top.day)?.peak.start === top.start ? top.day : undefined
})

/** 'desde hoy' or 'del mes', after each card's label */
const period = computed(() => highlights.value?.fromToday ? 'desde hoy' : 'del mes')

/*
  The student groups (giras de estudio) leave the country, so they're on Emigración: a card
  between the other two, counted like them (from today on the current month), and a plane on the
  heatmap's hours in which groups present. A plane on the Emigración tab marks a month with groups.
*/
const departures = computed(() => tipo.value === 'salida')
const girasRows = computed(() => props.giras?.rows ?? [])
const monthGiras = computed(() => summarizeGiras(girasRows.value, month.value))
/** Planes on the heatmap: groups with a time in the month (the note under it explains them) */
const girasMarked = computed(() => departures.value && monthGiras.value.flights > monthGiras.value.pending)
const cardGiras = computed(() => highlights.value?.fromToday ? summarizeGiras(girasRows.value, month.value, now.day) : monthGiras.value)
const girasHours = computed(() => girasByHour(girasRows.value))

/** A card's first day: 'Sábado 28', or 'Hoy' */
function longDay(day: string) {
	if (day === now.day) return 'Hoy'
	const text = formatWeekdayAndDay(day)
	return text.charAt(0).toUpperCase() + text.slice(1)
}
/** The next two: 'sáb 21', as the table writes it, or 'Hoy' */
const shortDay = (day: string) => day === now.day ? 'Hoy' : `${formatShortWeekday(day)} ${Number(day.slice(8, 10))}`

// USWDS links: the link color and an underline, thicker on hover
const LINK = 'rounded-xs text-primary underline decoration-1 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
// The first item is the card's value; then a divider, and the next two on a row each
const RANK = ['', 'mt-3 border-t border-default pt-2.5', 'mt-1']

const integer = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 })
const hours = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 })
/** '12 vuelos', with a no-break space: a narrow card never parts the number from its word */
const count = (value: number, one: string, many: string) => `${integer.format(value)}\u00a0${value === 1 ? one : many}`
const monthLong = new Intl.DateTimeFormat('es-CL', { month: 'long', year: 'numeric', timeZone: 'UTC' })
/** 'YYYY-MM' → 'octubre de 2026' */
const monthText = (value: string) => monthLong.format(Date.parse(`${value}-01T00:00:00Z`))

const tipoTabs = (Object.keys(PROCESOS) as Tipo[]).map(value => ({ label: PROCESOS[value], value }))
</script>

<template>
	<!-- Edge to edge on phones, a rounded card from `sm` up, like PDI -->
	<section class="border-y border-default bg-default shadow-xs sm:rounded-lg sm:border-x" aria-labelledby="monthly-title">
		<!-- Title and filters, separated from the results by a divider -->
		<div class="flex flex-wrap items-start justify-between gap-x-8 gap-y-5 border-b border-default p-4 sm:p-6">
			<div>
				<p class="text-xs font-bold tracking-widest text-primary uppercase">Vista mensual</p>
				<h2 id="monthly-title" class="mt-1 text-xl font-bold text-highlighted">{{ PROCESOS[tipo] }}</h2>
				<!-- on phones the month picker below already shows the month -->
				<p v-if="month" class="mt-0.5 text-sm text-muted first-letter:uppercase max-sm:hidden">{{ monthText(month) }}</p>
			</div>

			<!-- USWDS forms: related controls in a fieldset, with a visible legend as the label -->
			<div class="flex w-full flex-col gap-4 sm:w-auto sm:flex-row sm:flex-wrap sm:gap-6">
				<fieldset>
					<legend class="mb-1.5 text-sm font-medium text-toned">Proceso</legend>
					<UTabs v-model="tipo" :items="tipoTabs" :content="false" :ui="TABS_UI">
						<template #trailing="{ item }">
							<GirasTabMark v-if="item.value === 'salida' && monthGiras.flights" title="Giras de estudio en este mes" />
						</template>
					</UTabs>
				</fieldset>
				<MonthPicker v-if="month" v-model="month" :months="months" />
			</div>
		</div>

		<div v-if="highlights" class="p-4 sm:p-6">
			<!--
				The month's takeaways, in text as USWDS asks of data visualizations: its three busiest
				days and its three busiest 60 minutes (each a day's hora punta), each a link to that day
				on PDI. On the current month they count from today, and the labels say so. The first of
				each is the card's value, and the table marks it in bold; the next two show whether it
				stands out or is one of several peaks to plan for.
				A description list (not headings): the table and notes below don't belong to them.
				Each title is dark and semibold, at 16px, so the two read apart at a glance, while the
				first result stays the largest. Side by side from md: the longest value ("Miércoles 23,
				02:30–03:30") is 310px wide. On Emigración, the student groups' card sits between the
				two from xl, where three fit at that width (373px each), and after them below xl.
			-->
			<dl :class="['grid max-w-3xl gap-3 md:grid-cols-2 md:gap-4', { 'xl:max-w-6xl xl:grid-cols-3': departures }]">
				<div class="rounded-lg border border-default p-4">
					<dt class="text-base/6 font-semibold text-highlighted">Días con más pasajeros {{ period }}</dt>
					<dd class="mt-1">
						<ol role="list">
							<li v-for="(summary, i) in highlights.days" :key="summary.day" :class="RANK[i]">
								<template v-if="i === 0">
									<p class="text-2xl/8 font-semibold">
										<a :href="pdiDayHref(summary.day, tipo)" :class="[LINK, 'underline-offset-4']">{{ longDay(summary.day) }}</a>
									</p>
									<p class="text-toned">
										<span class="font-semibold text-highlighted">{{ integer.format(summary.total) }}</span> pasajeros
									</p>
								</template>
								<p v-else class="flex justify-between gap-4 text-sm">
									<a :href="pdiDayHref(summary.day, tipo)" :class="[LINK, 'underline-offset-2']">{{ shortDay(summary.day) }}</a>
									<span class="text-highlighted tabular-nums">{{ integer.format(summary.total) }}<span class="sr-only"> pasajeros</span></span>
								</p>
							</li>
						</ol>
					</dd>
				</div>
				<!--
					The student groups: their flights, the card's value, and students; then the day with
					the most flights (a link, like the other dates) and those whose STD is pending.
				-->
				<div v-if="departures" class="rounded-lg border border-default p-4 md:order-last xl:order-none">
					<dt class="flex items-center gap-1.5 text-base/6 font-semibold text-highlighted">
						<UIcon name="i-lucide-plane-takeoff" class="size-4 shrink-0 text-primary" />
						Giras de estudio {{ period }}
					</dt>
					<dd v-if="girasError" class="mt-1 text-toned">No se pudieron cargar.</dd>
					<dd v-else-if="!cardGiras.flights" class="mt-1 text-toned">
						{{ monthGiras.flights ? 'Ya no quedan en este mes.' : 'Ninguna en la planilla.' }}
					</dd>
					<dd v-else class="mt-1">
						<p class="text-2xl/8 font-semibold text-highlighted">{{ count(cardGiras.flights, 'vuelo', 'vuelos') }}</p>
						<p class="text-toned">
							<span class="font-semibold text-highlighted">{{ integer.format(cardGiras.students) }}</span>
							{{ cardGiras.students === 1 ? 'estudiante' : 'estudiantes' }}, en
							<span class="font-semibold text-highlighted">{{ integer.format(cardGiras.days) }}</span>
							{{ cardGiras.days === 1 ? 'día' : 'días' }}
						</p>
						<ul role="list" class="mt-3 border-t border-default pt-2.5 text-sm">
							<li v-if="cardGiras.busiest" class="flex justify-between gap-4">
								<span class="text-toned">
									Más en un día:
									<a :href="pdiDayHref(cardGiras.busiest.day, 'salida')" :class="[LINK, 'underline-offset-2']">{{ shortDay(cardGiras.busiest.day) }}</a>
								</span>
								<span class="text-highlighted tabular-nums">
									{{ integer.format(cardGiras.busiest.flights) }}<span class="sr-only"> {{ cardGiras.busiest.flights === 1 ? 'vuelo' : 'vuelos' }}</span>
								</span>
							</li>
							<li class="mt-1 flex justify-between gap-4">
								<span class="text-toned">Hora por confirmar</span>
								<span class="text-highlighted tabular-nums">
									{{ integer.format(cardGiras.pending) }}<span class="sr-only"> {{ cardGiras.pending === 1 ? 'vuelo' : 'vuelos' }}</span>
								</span>
							</li>
						</ul>
					</dd>
				</div>
				<div class="rounded-lg border border-default p-4">
					<dt class="text-base/6 font-semibold text-highlighted">Horas con más pasajeros {{ period }}</dt>
					<dd v-if="highlights.peaks.length" class="mt-1">
						<ol role="list">
							<li v-for="(peak, i) in highlights.peaks" :key="peak.day" :class="RANK[i]">
								<template v-if="i === 0">
									<p class="text-2xl/8 font-semibold text-balance">
										<a :href="pdiDayHref(peak.day, tipo)" :class="[LINK, 'underline-offset-4']">{{ longDay(peak.day) }}, {{ windowLabel(peak.start) }}</a>
									</p>
									<p class="text-toned">
										<span class="font-semibold text-highlighted">{{ integer.format(peak.pax) }}</span> pasajeros
									</p>
								</template>
								<p v-else class="flex justify-between gap-4 text-sm">
									<a :href="pdiDayHref(peak.day, tipo)" :class="[LINK, 'underline-offset-2']">{{ shortDay(peak.day) }}, {{ windowLabel(peak.start) }}</a>
									<span class="text-highlighted tabular-nums">{{ integer.format(peak.pax) }}<span class="sr-only"> pasajeros</span></span>
								</p>
							</li>
						</ol>
					</dd>
					<!-- on the month's last day, once its last 60 minutes (23:00–24:00) have begun -->
					<dd v-else class="mt-1 text-toned">Ya no quedan en este mes.</dd>
				</div>
			</dl>

			<!-- Color legend: what each class means, above the grid -->
			<div class="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-toned">
				<span class="font-medium">Pasajeros por hora</span>
				<ul class="flex flex-wrap gap-x-4 gap-y-1.5">
					<li v-for="(label, i) in HEAT_LABELS" :key="label" class="flex items-center gap-1.5 tabular-nums">
						<span :class="[`heat-${i}`, 'size-3.5 rounded-xs bg-(--heat)']" />
						{{ label }}
					</li>
				</ul>
			</div>

			<PaxHeatmap
				:days="days"
				:tipo="tipo"
				:month-label="formatMonth(month)"
				:busiest-day="highlights.days[0]?.day"
				:peak-day="tablePeakDay"
				:giras="girasMarked ? girasHours : undefined"
				class="mt-5"
			/>

			<!-- Each mark in the table, explained beside the same mark, centered on the first line -->
			<p class="mt-4 flex items-start gap-2 text-sm text-toned">
				<span aria-hidden="true" class="relative mt-1.5 h-2 w-6 shrink-0">
					<span class="absolute inset-x-0 top-[3px] h-0.5 rounded-full bg-accented" />
					<span class="absolute top-0 left-2 size-2 rounded-full bg-[#009d9a] ring-2 ring-(--ui-bg) dark:bg-[#2dd4bf]" />
				</span>
				<span>
					<span class="font-medium">Total:</span> el punto ubica el día entre el de menos pasajeros del mes (a la
					izquierda) y el de más (a la derecha).
				</span>
			</p>
			<p class="mt-1 flex items-start gap-2 text-sm text-toned">
				<span aria-hidden="true" class="mt-2 h-[3px] w-6 shrink-0 bg-(--ui-text-highlighted)" />
				<span><span class="font-medium">Hora punta:</span> los 60 minutos seguidos con más pasajeros del día.</span>
			</p>
			<p v-if="girasMarked" class="mt-1 flex items-start gap-2 text-sm text-toned">
				<span aria-hidden="true" class="mt-[3px] flex w-6 shrink-0 justify-center">
					<span :class="GIRAS_BADGE"><UIcon name="i-lucide-plane-takeoff" class="size-2.5" /></span>
				</span>
				<span>
					<span class="font-medium">Giras de estudio:</span> horas en que se presentan grupos<template v-if="giras?.presentacionHorasAntes">, {{ hours.format(giras.presentacionHorasAntes) }} h antes de su vuelo</template>. Con el puntero encima, cuántos vuelos.
				</span>
			</p>
			<p class="mt-1 text-sm text-muted">Cada fecha lleva a ese día en PDI.</p>
		</div>
		<p v-else class="p-4 text-sm text-muted sm:p-6">No hay datos para mostrar.</p>
	</section>
</template>
