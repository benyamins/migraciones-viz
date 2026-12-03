import { tenths, wholePax } from './pax'
import type { AvsecRule, PaxRow } from './types'

/*
  AVSEC machines. Each 10-minute segment of departures needs the machines of the avsec range
  its passengers fall in. The rules come from the data file (scripts/prepare.sql checks that
  every number of passengers falls in exactly one range), so no number of theirs is written here.
  Applied here rather than stored in the file: the machines follow from the passengers, which the
  file already has.

  Segment by segment, the machines jump up and back down within minutes. So the page also
  proposes a flattened model (Modelo aplanado), as PDI's for the booths, in two steps:
  1. Each hour gets the machines for the P75 of its segments' passengers, as PDI's model starts
     from the P75 of the hour's booths. A single busy 10 minutes doesn't raise the hour.
  2. The hours go in blocks of BLOCK_HOURS from midnight (00–02, 02–04…), and each block gets the
     machines of its busiest hour. The machines then hold for a whole block, and no hour gets
     fewer than its own.
*/

/** The percentile of each hour's 10-minute passengers the model covers: P75, as PDI's model. */
const PERCENTILE = 0.75
/** The hours in each of the model's blocks, from midnight: its machines change only between them. */
const BLOCK_HOURS = 2

/**
 * Machines for a segment's passengers (one decimal), rounded to a whole number as the chart
 * shows them. null if no range fits: only a data file without the rules.
 */
export function machinesFor(pax: number, rules: AvsecRule[]): number | null {
	const whole = Math.round(pax)
	const rule = rules.find(r => whole >= r.pax_min && (r.pax_max === null || whole <= r.pax_max))
	return rule ? rule.maquinas : null
}

/** A row's hour, 'HH:00'. */
export function hourOf(row: PaxRow): string {
	return `${row.dt_segmento.slice(11, 13)}:00`
}

/** The p-th percentile (0 to 1) of some values, interpolated as Excel's PERCENTILE.INC. */
function percentile(values: number[], p: number): number {
	const sorted = [...values].sort((a, b) => a - b)
	const rank = p * (sorted.length - 1)
	const below = Math.floor(rank)
	return sorted[below] + (rank - below) * (sorted[Math.ceil(rank)] - sorted[below])
}

/**
 * The flattened model (see above) for the departure rows of a single day: each hour's machines,
 * by 'HH:00', in time order. null if no range fits: only a data file without the rules.
 */
export function flattenedMachines(rows: PaxRow[], rules: AvsecRule[]): Map<string, number | null> {
	const paxByHour = new Map<string, number[]>()
	for (const row of rows) {
		const pax = paxByHour.get(hourOf(row))
		if (pax) pax.push(row.pax)
		else paxByHour.set(hourOf(row), [row.pax])
	}
	// 1. Each hour, the machines for the P75 of its passengers
	const hours = [...paxByHour].map(([hour, pax]) => ({
		hour,
		block: Math.floor(Number(hour.slice(0, 2)) / BLOCK_HOURS),
		machines: machinesFor(percentile(pax, PERCENTILE), rules),
	}))
	// 2. Each block, the machines of its busiest hour
	const busiest = (block: number) => hours
		.filter(other => other.block === block)
		.map(other => other.machines)
		.reduce((most, count) => most === null || count === null ? null : Math.max(most, count))
	return new Map(hours.map(({ hour, block }) => [hour, busiest(block)]))
}

export interface AvsecHour {
	/** 'HH:00' */
	hour: string
	/** Passengers in the hour (sum of its 10-minute segments), rounded. */
	pax: number
	/** The most machines among the hour's segments, i.e. what had to be open, as for the booths on PDI. */
	maquinas: number | null
	/** The flattened model's machines for the hour. */
	aplanado: number | null
}

/** One row per hour for the departure rows of a single day, in time order. */
export function summarizeAvsecByHour(rows: PaxRow[], rules: AvsecRule[]): AvsecHour[] {
	const hours = new Map<string, Omit<AvsecHour, 'aplanado'>>()
	for (const row of rows) {
		const hour = hourOf(row)
		const machines = machinesFor(row.pax, rules)
		const summary = hours.get(hour)
		if (!summary) {
			hours.set(hour, { hour, pax: tenths(row.pax), maquinas: machines })
			continue
		}
		summary.pax += tenths(row.pax)
		if (machines !== null && (summary.maquinas === null || machines > summary.maquinas)) summary.maquinas = machines
	}
	const flattened = flattenedMachines(rows, rules)
	// pax adds up whole tenths (see pax.ts) and is rounded once at the end
	return [...hours.values()].map(summary => ({
		...summary,
		pax: wholePax(summary.pax),
		aplanado: flattened.get(summary.hour) ?? null,
	}))
}
