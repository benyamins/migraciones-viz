<script setup lang="ts">
import { computed } from 'vue'
import { readQuery } from '../composables/urlQuery'
import { todayInChile } from '../data/days'
import { summarizeGiras } from '../data/giras'
import type { GirasData } from '../data/load'

const props = defineProps<{
	/** The student groups, once loaded: their file (2-3 KB) usually arrives well before the passengers. */
	giras?: GirasData
}>()

// The process and month MonthlyView will most likely show. On Emigración (from a link with
// ?proceso=salida), the placeholder holds the place of the student groups' card and note.
const departures = readQuery('proceso') === 'salida'
const today = todayInChile()
const month = readQuery('mes') ?? (readQuery('fecha') ?? today).slice(0, 7)
const monthGiras = computed(() => summarizeGiras(props.giras?.rows ?? [], month))
// The process tabs are wider with the plane Emigración shows on a month with groups (see MonthlyView)
const plane = computed(() => monthGiras.value.flights > 0)
// The note on the heatmap's planes: on Emigración, in a month with groups that have a time
const girasNote = computed(() => departures && monthGiras.value.flights > monthGiras.value.pending)
// The groups' card is one line ("Ninguna en la planilla.") without groups from today on the
// current month, or in the whole month on another
const girasCard = computed(() => summarizeGiras(props.giras?.rows ?? [], month, month === today.slice(0, 7) ? today : '').flights > 0)
</script>

<template>
	<!--
		Shown while the Parquet file loads. It repeats MonthlyView's layout block by block (same
		classes, about the same heights), so little jumps when the real content replaces it.
		Screen readers get one Spanish status message instead of every block.
	-->
	<div role="status">
		<span class="sr-only">Cargando datos…</span>
		<section aria-hidden="true" class="border-y border-default bg-default shadow-xs sm:rounded-lg sm:border-x">
			<div class="flex flex-wrap items-start justify-between gap-x-8 gap-y-5 border-b border-default p-4 sm:p-6">
				<div>
					<USkeleton class="h-4 w-28" />
					<USkeleton class="mt-1 h-7 w-28" />
					<USkeleton class="mt-0.5 h-5 w-32 max-sm:hidden" />
				</div>
				<div class="flex w-full flex-col gap-4 sm:w-auto sm:flex-row sm:flex-wrap sm:gap-6">
					<div>
						<USkeleton class="mb-1.5 h-5 w-14" />
						<USkeleton :class="['h-11 w-full sm:h-10', plane ? 'sm:w-58' : 'sm:w-53']" />
					</div>
					<div>
						<USkeleton class="mb-1.5 h-5 w-10" />
						<USkeleton class="h-11 w-full sm:h-10 sm:w-80" />
					</div>
				</div>
			</div>
			<div class="p-4 sm:p-6">
				<!--
					the cards (on Emigración, three: the student groups' between the other two from xl,
					after them below): title (24px line), value (32px) and passengers (24px), then a
					divider and two rows (20px lines), each bar centered on its line. The groups' card
					without groups: title and one line.
				-->
				<div :class="['grid max-w-3xl gap-3 md:grid-cols-2 md:gap-4', { 'xl:max-w-6xl xl:grid-cols-3': departures }]">
					<div
						v-for="card in departures ? 3 : 2"
						:key="card"
						:class="['rounded-lg border border-default p-4', { 'md:order-last xl:order-none': departures && card === 2 }]"
					>
						<div class="flex h-6 items-center"><USkeleton class="h-5 w-56" /></div>
						<div v-if="departures && card === 2 && !girasCard" class="mt-1 flex h-6 items-center">
							<USkeleton class="h-5 w-44" />
						</div>
						<template v-else>
							<div class="mt-1 flex h-8 items-center"><USkeleton class="h-7 w-40" /></div>
							<div class="flex h-6 items-center"><USkeleton class="h-5 w-32" /></div>
							<div class="mt-3 space-y-2 border-t border-default pt-3 pb-0.5">
								<div v-for="row in 2" :key="row" class="flex justify-between">
									<USkeleton class="h-4 w-28" />
									<USkeleton class="h-4 w-12" />
								</div>
							</div>
						</template>
					</div>
				</div>
				<!-- the color legend: its label and items wrap to 3 lines on phones, 2 on md, 1 from lg up -->
				<div class="mt-6 space-y-2">
					<USkeleton class="h-5 w-36 lg:w-full lg:max-w-2xl" />
					<USkeleton class="h-5 w-full max-w-md lg:hidden" />
					<USkeleton class="h-5 w-2/3 max-w-xs md:hidden" />
				</div>
				<!-- a month of rows -->
				<USkeleton class="mt-5 h-[52rem]" />
				<!-- the notes under it: one more on Emigración, for the student groups' planes -->
				<USkeleton class="mt-4 h-5 w-[36rem] max-w-full" />
				<USkeleton class="mt-1 h-5 w-96 max-w-full" />
				<USkeleton v-if="girasNote" class="mt-1 h-5 w-[34rem] max-w-full" />
				<USkeleton class="mt-1 h-5 w-64" />
			</div>
		</section>
	</div>
</template>
