<script setup lang="ts">
import { computed } from 'vue'
import { readQuery } from '../composables/urlQuery'
import { todayInChile } from '../data/days'
import { girasOfDay, type GirasForDay } from '../data/giras'
import type { GirasData } from '../data/load'
import ChartSkeleton from './ChartSkeleton.vue'

const props = defineProps<{
	/** The student groups, once loaded: their file (2-3 KB) usually arrives well before the passengers. */
	giras?: GirasData
}>()

// The day and process DailyView will most likely show (see usePageDay). On Emigración (from a
// link with ?proceso=salida), the placeholder holds the place of the day's student groups' strip:
// until the groups load, that of a day without them. With the presentation rule, which the
// strip's text gives, as DailyView does.
const departures = readQuery('proceso') === 'salida'
const day = readQuery('fecha') ?? todayInChile()
const dayGiras = computed<GirasForDay>(() => ({
	...girasOfDay(props.giras?.rows ?? [], day),
	horasAntes: props.giras?.presentacionHorasAntes,
}))
const giras = computed(() => departures ? dayGiras.value : undefined)
// The process tabs are wider with the plane Emigración shows on a day with groups (see DailyView)
const plane = computed(() => dayGiras.value.timed.length + dayGiras.value.pending.length > 0)
</script>

<template>
	<!--
		Shown while the Parquet file loads. It repeats DailyView's layout block by block (same
		classes, same heights), so nothing jumps when the real content replaces it.
		Screen readers get one Spanish status message instead of every block.
	-->
	<div role="status">
		<span class="sr-only">Cargando datos…</span>
		<section aria-hidden="true" class="border-y border-default bg-default shadow-xs sm:rounded-lg sm:border-x">
			<div class="flex flex-wrap items-start justify-between gap-x-8 gap-y-5 border-b border-default p-4 sm:p-6">
				<div class="flex w-full flex-wrap items-start justify-between gap-4 lg:w-auto">
					<div>
						<USkeleton class="h-4 w-24" />
						<USkeleton class="mt-1 h-7 w-28" />
						<USkeleton class="mt-0.5 h-5 w-60 max-sm:hidden" />
					</div>
					<USkeleton class="h-11 w-48 sm:h-10 lg:hidden" />
				</div>
				<div class="flex w-full flex-col gap-4 sm:w-auto sm:flex-row sm:flex-wrap sm:gap-6">
					<div>
						<USkeleton class="mb-1.5 h-5 w-14" />
						<USkeleton :class="['h-11 w-full sm:h-10', plane ? 'sm:w-58' : 'sm:w-53']" />
					</div>
					<div>
						<USkeleton class="mb-1.5 h-5 w-11" />
						<USkeleton class="h-11 w-full sm:h-10 sm:w-80" />
					</div>
				</div>
			</div>

			<div class="grid gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-0">
				<ChartSkeleton class="lg:pr-6" :day="day" :giras="giras" />
				<div class="hidden overflow-hidden lg:block lg:border-l lg:border-default lg:pl-6 lg:contain-size">
					<USkeleton class="h-5 w-36" />
					<USkeleton class="h-4 w-72" />
					<div class="mt-4 space-y-3.5">
						<USkeleton v-for="row in 11" :key="row" class="h-5" />
					</div>
				</div>
			</div>
		</section>
	</div>
</template>
