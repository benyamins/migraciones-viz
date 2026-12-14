import { useMediaQuery } from '@vueuse/core'
import { computed, shallowRef } from 'vue'
import { wallClockToMs } from '../data/days'
import { HOUR } from '../lib/dayChart'
import type { EChartsType } from '../lib/echarts'

/*
  What a departures chart (PDI's Emigración, AVSEC) needs to line the strip of student groups
  above it (GirasStrip) up with its x axis: where the axis runs, and how many hours a block takes.
*/

/**
 * How far in, in px, the x axis starts: room for the y axis' labels and, above them, the legend
 * the strip of student groups puts left of its blocks ("Vuelos", 34px, and 8px before the blocks;
 * see GirasStrip). The same with or without the strip, so the plot keeps its size and place when
 * the process or the day changes.
 */
export const GUTTER = 44

/** For a chart drawn on `day` ('YYYY-MM-DD'): its EChart's `drawn` handler, and what the strip reads. */
export function useGirasStrip(day: () => string) {
	/**
	 * Where the x axis runs, from 00:00 to 24:00, in px from the chart's left and right edges. The
	 * y axes' labels set it (see the chart's `grid`), so it changes with the day, the passengers
	 * switch and the width: the strip reads it after every draw to line its hours up with the
	 * chart's. Undefined until the chart first draws.
	 */
	const axis = shallowRef<{ left: number; right: number; width: number }>()

	function onDrawn(chart: EChartsType) {
		const start = wallClockToMs(`${day()}T00:00:00`)
		const left = chart.convertToPixel({ xAxisIndex: 0 }, start) as number
		const right = chart.convertToPixel({ xAxisIndex: 0 }, start + 24 * HOUR) as number
		if (!Number.isFinite(left) || !Number.isFinite(right)) return
		const next = { left, right: chart.getWidth() - right, width: right - left }
		const now = axis.value
		if (!now || now.left !== next.left || now.right !== next.right || now.width !== next.width) axis.value = next
	}

	// A block of the strip must be wide enough to tap: 40px with a finger, 28px with a mouse, where
	// its button (4px less) has WCAG's 24px minimum, so a 1280px laptop keeps blocks of one hour
	// (29px). WCAG's best is 44px; at 44, a 360px phone's blocks of four hours (40px) would take six,
	// off its axis' labels. Where an hour is narrower, as on phones (10px), a block takes 2, 3, 4 or 6
	// hours, from 00:00, so it still starts on the chart's hour lines.
	const coarsePointer = useMediaQuery('(pointer: coarse)')
	const hoursPerBlock = computed(() => {
		if (!axis.value) return 1
		const hour = axis.value.width / 24
		const narrowest = coarsePointer.value ? 40 : 28
		return [1, 2, 3, 4].find(hours => hours * hour >= narrowest) ?? 6
	})

	return { axis, hoursPerBlock, onDrawn }
}
