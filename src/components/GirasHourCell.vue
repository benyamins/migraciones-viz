<script setup lang="ts">
import { computed } from 'vue'
import { hourRange, studentsOf, type GirasForDay } from '../data/giras'
import type { GiraRow } from '../data/types'
import GirasPopover from './GirasPopover.vue'

const props = defineProps<{
	/** 'YYYY-MM-DD', the table's day */
	day: string
	/** The row's hour, 'HH:00' */
	hour: string
	/** The flights whose groups present in that hour: none leaves the cell empty. */
	flights: GiraRow[]
	/** The day's student groups, for what their list says of the file. */
	giras?: GirasForDay
}>()

const start = computed(() => Number(props.hour.slice(0, 2)))

const integer = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 })

/** The button's name for screen readers: its number first (WCAG: the visible text starts the name). */
const name = computed(() => {
	const flights = props.flights.length
	const students = studentsOf(props.flights)
	return `${integer.format(flights)} ${flights === 1 ? 'vuelo' : 'vuelos'}, ${integer.format(students)} ${students === 1 ? 'estudiante' : 'estudiantes'}, presentación de ${hourRange(start.value, start.value + 1).replace('–', ' a ')}`
})
</script>

<template>
	<!--
		A cell of the Giras column of the hourly tables (HourlyTable on PDI, AvsecHourlyTable): the
		hour's student groups, on a button like the strip's blocks that opens the same list. 24px
		tall, so the row keeps its 32px; the whole cell takes the tap (after:).
	-->
	<td class="relative px-1.5 py-1">
		<!-- The same card as the strip's blocks: an hour is a block of one -->
		<GirasPopover
			v-if="flights.length"
			title="Bloque horario de presentación"
			:range="hourRange(start, start + 1)"
			:day="day"
			:timed="flights"
			:horas-antes="giras?.horasAntes"
			:updated-at="giras?.updatedAt"
		>
			<button
				type="button"
				:aria-label="name"
				class="flex h-6 items-center gap-0.5 rounded-xs bg-default px-1.5 text-sm/4 font-semibold text-primary ring-1 ring-primary/50 ring-inset after:absolute after:inset-0 hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary data-[state=open]:bg-primary data-[state=open]:text-inverted data-[state=open]:ring-primary"
			>
				<UIcon name="i-lucide-plane-takeoff" class="size-3.5 shrink-0" />{{ flights.length }}
			</button>
		</GirasPopover>
	</td>
</template>
