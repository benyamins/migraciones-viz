<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import { formatShortDate, formatUpdatedAt, formatWeekdayAndDay } from '../data/days'
import { bothCodes, flightCodes, studentsOf } from '../data/giras'
import type { GiraRow } from '../data/types'

const props = defineProps<{
	/** What the list covers: 'Giras del día', or 'Bloque horario de presentación' with its `range`. */
	title: string
	/** The block's hours ('12:00–12:59'), after the title, never split across two lines. */
	range?: string
	/** 'YYYY-MM-DD', the day on screen */
	day: string
	/** Flights with a presentation time, in time order. */
	timed: GiraRow[]
	/** Flights whose STD is pending: the day's list ends with them. */
	pending?: GiraRow[]
	/** How many hours before its STD a group presents (from the file). */
	horasAntes?: number
	/** When the file was prepared. */
	updatedAt?: Date
}>()

const emit = defineEmits<{ close: [] }>()

// It mounts when its popover opens. Taking the focus then, before the popover would give it to
// its first button (Cerrar), lets keyboard users into the list (the popover sits at the end of
// the page), and a screen reader starts reading from the top.
const root = useTemplateRef<HTMLElement>('root')
onMounted(() => root.value?.focus({ preventScroll: true }))

const integer = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 })
const hours = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 })

const all = computed(() => [...props.timed, ...(props.pending ?? [])])
const summary = computed(() => {
	const flights = all.value.length
	const students = studentsOf(all.value)
	// no-break spaces: a narrow line never parts a number from its word
	return `${integer.format(flights)}\u00a0${flights === 1 ? 'vuelo' : 'vuelos'} · ${integer.format(students)}\u00a0${students === 1 ? 'estudiante' : 'estudiantes'}`
})

/** The STD, with its day when the flight leaves the day after its group presents (an STD before 03:00). */
function std(flight: GiraRow): string {
	if (!flight.std_local) return 'Pendiente'
	return flight.fecha_vuelo === props.day ? flight.std_local : `${flight.std_local} del ${formatWeekdayAndDay(flight.fecha_vuelo)}`
}

const sections = computed(() => [
	{ key: 'timed', heading: undefined, flights: props.timed },
	{ key: 'pending', heading: 'Hora por confirmar', flights: props.pending ?? [] },
].filter(section => section.flights.length))
</script>

<template>
	<!--
		The flights of a block (or of the day), for the strip in GirasStrip.vue. Every column of
		giras.parquet but agencia, which isn't published (see README.md). It scrolls inside the
		popover when it's taller than the screen leaves.
	-->
	<div ref="root" tabindex="-1" class="flex min-h-0 flex-col outline-none">
		<div class="flex items-start gap-3 border-b border-default py-3 ps-4 pe-2">
			<div class="min-w-0 flex-1">
				<p class="text-xs text-muted">{{ formatShortDate(day) }}</p>
				<!--
					the popover's own outline: it sits at the end of the page, outside the card's. A
					block's title says what its hours are (on phones a block takes up to six): the
					hours go on the next line when both don't fit, as they don't in 23rem.
				-->
				<h2 class="text-lg/7 font-semibold text-highlighted">
					{{ title }} <span v-if="range" class="whitespace-nowrap">{{ range }}</span>
				</h2>
				<!-- as in the strip: the flights without a time stand out a little -->
				<p class="text-sm text-toned">
					{{ summary }}<template v-if="pending?.length"> · <span class="font-semibold text-highlighted">{{ integer.format(pending.length) }}&nbsp;sin hora</span></template>
				</p>
			</div>
			<UButton
				icon="i-lucide-x"
				color="neutral"
				variant="ghost"
				aria-label="Cerrar"
				class="shrink-0 justify-center max-sm:size-11"
				@click="emit('close')"
			/>
		</div>

		<div class="min-h-0 overflow-y-auto overscroll-contain px-4">
			<section v-for="section in sections" :key="section.key">
				<!--
					The flights without a time get a section heading, not a field label: in sentence
					case, 16px, with more room above it than before its first flight, and on a pale
					gray band across the popover (USWDS base-lightest and ink), so it doesn't read as
					one more flight, whose codes are as large and bold
				-->
				<h3
					v-if="section.heading"
					class="-mx-4 mt-3 bg-elevated px-4 py-2 text-base/6 font-semibold text-highlighted"
				>
					{{ section.heading }}
				</h3>
				<ul>
					<li
						v-for="(flight, i) in section.flights"
						:key="i"
						class="border-b border-default py-3 last:border-0"
					>
						<div class="flex items-baseline justify-between gap-3">
							<p class="min-w-0 font-semibold text-highlighted">
								{{ flightCodes(flight) ?? `${bothCodes(flight.aerolinea, flight.aerolinea_iata)} · sin número de vuelo` }}
							</p>
							<p class="shrink-0 text-sm text-toned">
								<span class="font-semibold text-highlighted">{{ integer.format(flight.student_pax) }}</span>
								{{ flight.student_pax === 1 ? 'estudiante' : 'estudiantes' }}
							</p>
						</div>
						<dl class="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
							<div>
								<dt class="text-xs text-muted">Presentación</dt>
								<dd class="font-medium text-highlighted tabular-nums">
									{{ flight.dt_presentacion?.slice(11, 16) ?? 'Por confirmar' }}
								</dd>
							</div>
							<div>
								<dt class="text-xs text-muted">Salida (STD)</dt>
								<dd class="font-medium text-highlighted tabular-nums">{{ std(flight) }}</dd>
							</div>
							<div>
								<dt class="text-xs text-muted">Aerolínea</dt>
								<dd class="text-highlighted">
									{{ flight.aerolinea_nombre }}
									<span class="block text-xs text-muted">{{ bothCodes(flight.aerolinea, flight.aerolinea_iata) }}</span>
								</dd>
							</div>
							<div>
								<dt class="text-xs text-muted">Destino</dt>
								<dd class="text-highlighted">
									<template v-if="flight.aeropuerto_destino">
										{{ flight.destino_ciudad }}
										<span class="block text-xs text-muted">{{ bothCodes(flight.aeropuerto_destino, flight.destino_iata) }}</span>
									</template>
									<template v-else>Sin informar</template>
								</dd>
							</div>
						</dl>
					</li>
				</ul>
			</section>
		</div>

		<p class="border-t border-default px-4 py-2.5 text-xs text-muted">
			<template v-if="horasAntes">
				Presentación: {{ hours.format(horasAntes) }} h antes de la salida, en todos los vuelos.
			</template>
			<template v-if="updatedAt">
				Giras actualizadas el {{ formatUpdatedAt(updatedAt) }}.
			</template>
		</p>
	</div>
</template>
