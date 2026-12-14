<script setup lang="ts">
import type { GirasForDay } from '../data/giras'
import GirasStrip from './GirasStrip.vue'

// The async chart's props (rows, day...) also reach this placeholder: only its class, the day
// and the student groups are used
defineOptions({ inheritAttrs: false })

withDefaults(defineProps<{
	/** Width of each legend item, in the chart's legend order. Default: CapacityChart's three. */
	legend?: string[]
	/** 'YYYY-MM-DD', the chart's day */
	day?: string
	/**
	 * The chart's student groups, on PDI's departures and on AVSEC: the placeholder then holds the
	 * place of their strip (GirasStrip), with its button and blocks when the day has flights.
	 */
	giras?: GirasForDay
}>(), {
	legend: () => ['w-48', 'w-22', 'w-36'],
	day: '',
})
</script>

<template>
	<!--
		Placeholder with the same size as a chart (legend row + chart), shown while the ECharts
		chunk downloads. USkeleton marks each block as an English "loading" alert, so the blocks
		are hidden from screen readers and one Spanish status message is announced.
	-->
	<div role="status" :class="$attrs.class">
		<span class="sr-only">Cargando gráfico…</span>
		<div aria-hidden="true">
			<!-- same flex/wrap rules as the real legend row, so it wraps the same way on phones -->
			<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
				<div class="flex flex-wrap gap-x-5 gap-y-1.5">
					<USkeleton v-for="(width, i) in legend" :key="i" :class="['h-5', width]" />
				</div>
				<USkeleton class="h-5 w-40" />
			</div>
			<!--
				The strip itself, invisible, holds its place: its text takes as many lines as it will
				take at this width (four on a 360px phone, one beside the table at 1440px), so the
				chart doesn't move when it arrives. Gray blocks over it, in its layout.
			-->
			<div v-if="giras" class="relative mt-5">
				<GirasStrip class="invisible" :day="day" :giras="giras" :hours-per-block="1" />
				<div class="absolute inset-0 flex flex-col">
					<div class="flex min-h-0 flex-1 justify-between gap-4">
						<div class="flex flex-col">
							<USkeleton class="h-5 w-36" />
							<USkeleton class="mt-0.5 w-48 flex-1 sm:w-80" />
						</div>
						<USkeleton v-if="giras.timed.length || giras.pending.length" class="h-10 w-28 self-start max-sm:h-11" />
					</div>
					<USkeleton v-if="giras.timed.length" class="mt-2 h-10 shrink-0 max-sm:h-11" />
				</div>
			</div>
			<USkeleton class="mt-3 h-80 sm:h-96" />
		</div>
	</div>
</template>
