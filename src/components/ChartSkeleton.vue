<script setup lang="ts">
import { computed } from 'vue'
import type { GirasForDay } from '../data/giras'

// The async chart's props (rows, day...) also reach this placeholder: only its class and the
// student groups are used
defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
	/** Width of each legend item, in the chart's legend order. Default: CapacityChart's three. */
	legend?: string[]
	/**
	 * CapacityChart's student groups and process, on PDI: the placeholder then holds the place of
	 * what GirasStrip shows, with its button and blocks when the day has flights.
	 */
	giras?: GirasForDay
	arrivals?: boolean
}>(), {
	legend: () => ['w-48', 'w-22', 'w-36'],
})

const flights = computed(() => (props.giras?.timed.length ?? 0) + (props.giras?.pending.length ?? 0))
// GirasStrip shows nothing on Inmigración for a day without groups, and no blocks there
const strip = computed(() => props.giras && (!props.arrivals || flights.value > 0))
const blocks = computed(() => !props.arrivals && !!props.giras?.timed.length)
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
			<div v-if="strip" class="mt-5">
				<div class="flex items-start justify-between gap-4">
					<div>
						<USkeleton class="h-5 w-36" />
						<!-- on phones the text under the title takes 2 lines on Inmigración, 3 with blocks -->
						<USkeleton :class="['mt-0.5 h-5 w-48 sm:w-80', { 'max-sm:h-10': arrivals, 'max-sm:h-15': blocks }]" />
					</div>
					<USkeleton v-if="flights" :class="['h-10 max-sm:h-11', arrivals ? 'w-44' : 'w-28']" />
				</div>
				<USkeleton v-if="blocks" class="mt-2 h-10 max-sm:h-11" />
			</div>
			<USkeleton class="mt-3 h-80 sm:h-96" />
		</div>
	</div>
</template>
