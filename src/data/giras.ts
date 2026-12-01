import type { GiraRow } from './types'

/*
  The student groups (giras de estudio) on PDI's departures chart go by the hour they present at
  the airport, not by their STD: the chart's passengers are the ones presenting at the control,
  and a group that leaves at 15:30 has passed emigración by then. A group presenting at 22:30 for
  a flight at 01:30 belongs to the day before the flight.
*/

/** The student groups of one day. */
export interface GirasDay {
	/** Flights whose groups present on the day, by presentation time. */
	timed: GiraRow[]
	/** Flights of the day whose STD is pending, so without a presentation time yet. */
	pending: GiraRow[]
}

/** What the PDI chart needs for its strip of student groups: the day's flights and the file's facts. */
export interface GirasForDay extends GirasDay {
	/** When scripts/prepare-giras.sql generated the file. */
	updatedAt?: Date
	/** How many hours before its STD a group presents (data/reglas-giras.json). */
	horasAntes?: number
	/** Set when giras.parquet couldn't be loaded. */
	error?: Error
}

export function girasOfDay(rows: GiraRow[], day: string): GirasDay {
	const timed = rows
		.filter(row => row.dt_presentacion?.startsWith(day))
		.sort((a, b) => a.dt_presentacion!.localeCompare(b.dt_presentacion!))
	const pending = rows.filter(row => row.dt_presentacion == null && row.fecha_vuelo === day)
	return { timed, pending }
}

/** Some hours of the day, from `start` up to `end` (exclusive), and the flights presenting in them. */
export interface GiraBlock {
	start: number
	end: number
	flights: GiraRow[]
}

/** The day in blocks of `hours` hours (1, 2, 3, 4 or 6), from 00:00, with each block's flights. */
export function blocksOf(flights: GiraRow[], hours: number): GiraBlock[] {
	const blocks: GiraBlock[] = Array.from({ length: 24 / hours }, (_, i) => ({
		start: i * hours,
		end: (i + 1) * hours,
		flights: [],
	}))
	for (const flight of flights) {
		const hour = Number(flight.dt_presentacion!.slice(11, 13))
		blocks[Math.floor(hour / hours)].flights.push(flight)
	}
	return blocks
}

/** All the students of some flights. */
export function studentsOf(flights: GiraRow[]): number {
	return flights.reduce((sum, flight) => sum + flight.student_pax, 0)
}

/** Hours `start` to `end` (exclusive) as text: (12, 13) → '12:00–12:59'. */
export function hourRange(start: number, end: number): string {
	const pad = (hour: number) => String(hour).padStart(2, '0')
	return `${pad(start)}:00–${pad(end - 1)}:59`
}
