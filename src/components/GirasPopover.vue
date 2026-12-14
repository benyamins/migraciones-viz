<script setup lang="ts">
import type { GiraRow } from '../data/types'
import GirasDetail from './GirasDetail.vue'

// GirasDetail's props: the popover passes them on
const props = defineProps<{
	title: string
	kicker?: string
	day: string
	timed: GiraRow[]
	pending?: GiraRow[]
	horasAntes?: number
	updatedAt?: Date
}>()

// Below its button (above it when there's more room there), with an arrow to it, as wide as a
// phone allows, and no taller than the screen leaves: the list scrolls inside.
const ui = {
	content: 'flex w-[min(23rem,calc(100vw-1rem))] max-h-[min(36rem,var(--reka-popover-content-available-height))] flex-col',
}
const content = { side: 'bottom' as const, sideOffset: 6, collisionPadding: 8 }
</script>

<template>
	<!--
		A list of student groups' flights, opened by the button in its slot: the strip's blocks and
		"Ver lista" (GirasStrip), and the hours of the tables (GirasHourCell). Not a tooltip: the
		details are long and needed on phones, so a button opens them, by click, tap or keyboard
		(USWDS: tooltips only for short, non-essential text). Escape closes it.
	-->
	<UPopover arrow :content="content" :ui="ui">
		<slot />
		<template #content="{ close }">
			<GirasDetail v-bind="props" @close="close" />
		</template>
	</UPopover>
</template>
