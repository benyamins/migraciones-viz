<script setup lang="ts">
import { useElementSize } from '@vueuse/core'
import { computed, useId, useTemplateRef, watch } from 'vue'
import { blocksOf, hourRange, studentsOf, type GiraBlock, type GirasForDay } from '../data/giras'
import GirasDetail from './GirasDetail.vue'

const props = defineProps<{
	/** 'YYYY-MM-DD' */
	day: string
	giras: GirasForDay
	/** Hours in a block: 1 where an hour is wide enough to tap, else 2, 3, 4 or 6 (see CapacityChart). */
	hoursPerBlock: number
	/** Where the chart's x axis runs, in px from the chart's edges. Undefined until the chart draws. */
	axis?: { left: number; right: number }
	/** The summary alone, without the blocks: for the table view, which has no x axis. */
	summaryOnly?: boolean
}>()

/**
 * The width of the legend left of the blocks, in px (0 without blocks). The chart's axis starts
 * at least that far in, so the legend fits in the column of its y axis' labels (see CapacityChart).
 */
const legendWidth = defineModel<number>('legendWidth', { default: 0 })

// Unique, as PDI has two strips: over the chart, and over the table on phones (see DailyView)
const titleId = useId()

const integer = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 })
const hours = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 })

/** '1.385 estudiantes', with a no-break space: a narrow line never parts the number from its word */
function count(value: number, one: string, many: string) {
	return `${integer.format(value)} ${value === 1 ? one : many}`
}

const flights = computed(() => props.giras.timed.length + props.giras.pending.length)
const summary = computed(() => {
	const students = studentsOf(props.giras.timed) + studentsOf(props.giras.pending)
	return `${count(flights.value, 'vuelo', 'vuelos')} · ${count(students, 'estudiante', 'estudiantes')}`
})

const blocks = computed(() => blocksOf(props.giras.timed, props.hoursPerBlock))

const legend = useTemplateRef<HTMLElement>('legend')
const { width: legendSize } = useElementSize(legend, undefined, { box: 'border-box' })
watch(legendSize, width => {
	legendWidth.value = Math.ceil(width)
})

/** On the block, under its count: '12h', or '8–12' for a block of four hours (an 'h' more wouldn't fit). */
function label(block: GiraBlock) {
	return block.end - block.start === 1 ? `${block.start}h` : `${block.start}–${block.end}`
}

/** The block's name for screen readers: its label first (WCAG: the visible text starts the name). */
function blockName(block: GiraBlock) {
	const students = studentsOf(block.flights)
	return `${label(block)}: ${count(block.flights.length, 'vuelo', 'vuelos')}, ${count(students, 'estudiante', 'estudiantes')}, presentación de ${hourRange(block.start, block.end).replace('–', ' a ')}`
}

// The popovers: below their button (above it when there's more room there), with an arrow to it,
// as wide as a phone allows, and no taller than the screen leaves: the list scrolls inside.
const popoverUi = {
	content: 'flex w-[min(23rem,calc(100vw-1rem))] max-h-[min(36rem,var(--reka-popover-content-available-height))] flex-col',
}
const popoverContent = { side: 'bottom' as const, sideOffset: 6, collisionPadding: 8 }
</script>

<template>
	<!--
		The day's student groups (giras de estudio) above PDI's departures chart: one block per hour
		of the x axis, under which it sits, with the number of flights whose groups present at the
		airport then. A block opens the list of its flights; "Ver lista" opens the day's. Not a
		tooltip: the details are long and needed on phones, so a button opens them, by click, tap or
		keyboard (USWDS: tooltips only for short, non-essential text).
	-->
	<section :aria-labelledby="titleId">
		<!-- The list's button stays at the right of the text on phones too: one row less above the chart -->
		<div class="flex items-start justify-between gap-4">
			<div class="min-w-0">
				<h3 :id="titleId" class="flex items-center gap-1.5 text-sm font-semibold text-highlighted">
					<UIcon name="i-lucide-plane-takeoff" class="size-4 shrink-0 text-primary" />
					Giras de estudio
				</h3>
				<p v-if="giras.error" class="text-sm text-toned">No se pudieron cargar.</p>
				<p v-else-if="!flights" class="text-sm text-toned">Ninguna en la planilla para este día.</p>
				<!--
					The flights without a time stand out a little (USWDS: font weight, not a tag). How the
					blocks are placed, when there are blocks.
				-->
				<p v-else class="text-sm text-toned">
					{{ summary }}<template v-if="giras.pending.length"> · <span class="font-semibold text-highlighted">{{ integer.format(giras.pending.length) }}&nbsp;sin hora</span></template><span v-if="!summaryOnly && giras.timed.length" class="text-muted max-sm:block"><span class="max-sm:hidden"> · </span>por hora de presentación<template v-if="giras.horasAntes"> ({{ hours.format(giras.horasAntes) }} h antes de la salida)</template></span>
				</p>
			</div>
			<UPopover v-if="flights" arrow :content="popoverContent" :ui="popoverUi">
				<!-- Its name also names the popover: "Ver lista" alone wouldn't say which -->
				<UButton
					label="Ver lista"
					aria-label="Ver lista de las giras del día"
					icon="i-lucide-list"
					color="neutral"
					variant="outline"
					class="h-10 shrink-0 justify-center max-sm:h-11"
				/>
				<template #content="{ close }">
					<GirasDetail
						title="Giras del día"
						:day="day"
						:timed="giras.timed"
						:pending="giras.pending"
						:horas-antes="giras.horasAntes"
						:updated-at="giras.updatedAt"
						@close="close"
					/>
				</template>
			</UPopover>
		</div>

		<!--
			The x axis' length, from 00:00 to 24:00 (see CapacityChart). Hidden until the chart has
			drawn and said where its axis runs.
		-->
		<div
			v-if="!summaryOnly && giras.timed.length"
			:class="['relative mt-2', { invisible: !axis }]"
			:style="{
				marginLeft: axis ? `${axis.left}px` : undefined,
				marginRight: axis ? `${axis.right}px` : undefined,
			}"
		>
			<!--
				What a block's two lines are, left of the blocks, in the column of the y axis' labels:
				right-aligned like them, each line level with the blocks' own. Screen readers have it
				in each block's name.
			-->
			<div
				ref="legend"
				aria-hidden="true"
				class="absolute inset-y-0 right-full flex flex-col justify-center pe-2 text-end text-[0.6875rem] whitespace-nowrap text-muted"
			>
				<span class="leading-4">Vuelos</span>
				<span class="leading-3.5">Hora</span>
			</div>
			<!-- One column per block, with a hairline where each starts, like the chart's hour lines -->
			<div
				class="grid h-10 rounded-xs border border-default bg-muted max-sm:h-11"
				:style="{
					gridTemplateColumns: `repeat(${blocks.length}, minmax(0, 1fr))`,
					backgroundImage: 'linear-gradient(to right, var(--ui-border) 1px, transparent 1px)',
					backgroundSize: `calc(100% / ${blocks.length}) 100%`,
				}"
			>
				<template v-for="block in blocks" :key="block.start">
					<UPopover v-if="block.flights.length" arrow :content="popoverContent" :ui="popoverUi">
						<!--
							A button, styled like the USWDS outline button: blue means it opens something.
							Filled while its list is open.
						-->
						<button
							type="button"
							:aria-label="blockName(block)"
							class="m-0.5 flex min-w-0 flex-col items-center justify-center rounded-xs bg-default text-primary ring-1 ring-primary/50 ring-inset hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary data-[state=open]:bg-primary data-[state=open]:text-inverted data-[state=open]:ring-primary"
						>
							<span class="flex items-center gap-0.5 text-sm/4 font-semibold tabular-nums">
								<UIcon name="i-lucide-plane-takeoff" class="size-3.5 shrink-0" />{{ block.flights.length }}
							</span>
							<span class="text-[0.6875rem]/3.5 tracking-tight whitespace-nowrap tabular-nums">{{ label(block) }}</span>
						</button>
						<template #content="{ close }">
							<GirasDetail
								kicker="Presentación"
								:title="hourRange(block.start, block.end)"
								:day="day"
								:timed="block.flights"
								:horas-antes="giras.horasAntes"
								:updated-at="giras.updatedAt"
								@close="close"
							/>
						</template>
					</UPopover>
					<span v-else aria-hidden="true" />
				</template>
			</div>
		</div>
	</section>
</template>
