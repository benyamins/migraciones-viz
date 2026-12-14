import type { GiraRow } from './types'

/*
  The student groups (giras de estudio) on PDI's departures chart go by the hour they present at
  the airport, not by their STD: the chart's passengers are the ones presenting at the control,
  and a group that leaves at 15:30 has passed emigración by then. AVSEC's chart has the same
  departing passengers, so the groups go there the same way. A group presenting at 22:30 for a
  flight at 01:30 belongs to the day before the flight.
*/

/** The student groups of one day. */
export interface GirasDay {
	/** Flights whose groups present on the day, by presentation time. */
	timed: GiraRow[]
	/** Flights of the day whose STD is pending, so without a presentation time yet. */
	pending: GiraRow[]
}

/** What a departures chart (PDI, AVSEC) needs for its strip of student groups: the day's flights and the file's facts. */
export interface GirasForDay extends GirasDay {
	/** When jac-etl last changed the flights (see GirasData). */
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

/**
 * Each day's flights by the hour their groups present: 'YYYY-MM-DD' → 24 lists, 00 to 23, for the
 * month's heatmap. The flights whose STD is pending have no hour, so they aren't in it.
 */
export function girasByHour(rows: GiraRow[]): Map<string, GiraRow[][]> {
	const days = new Map<string, GiraRow[][]>()
	for (const row of rows) {
		if (!row.dt_presentacion) continue
		const day = row.dt_presentacion.slice(0, 10)
		let hours = days.get(day)
		if (!hours) {
			hours = Array.from({ length: 24 }, () => [])
			days.set(day, hours)
		}
		hours[Number(row.dt_presentacion.slice(11, 13))].push(row)
	}
	return days
}

/** What the month's card says of the student groups (see summarizeGiras). */
export interface GirasSummary {
	flights: number
	students: number
	/** How many days have groups */
	days: number
	/** The day with the most flights (the most students on a tie, then the earliest). Undefined without flights. */
	busiest?: { day: string; flights: number }
	/** Flights whose STD is pending */
	pending: number
}

/**
 * The student groups of a month ('YYYY-MM'), from the day `from` on ('YYYY-MM-DD') when given.
 * Each flight counts on the day its group presents, or on its own day while its STD is pending,
 * as on PDI (girasOfDay).
 */
export function summarizeGiras(rows: GiraRow[], month: string, from = ''): GirasSummary {
	const byDay = new Map<string, GiraRow[]>()
	for (const row of rows) {
		const day = row.dt_presentacion?.slice(0, 10) ?? row.fecha_vuelo
		if (!day.startsWith(month) || day < from) continue
		const list = byDay.get(day)
		if (list) list.push(row)
		else byDay.set(day, [row])
	}

	let busiest: GirasSummary['busiest']
	let busiestStudents = 0
	for (const day of [...byDay.keys()].sort()) {
		const flights = byDay.get(day)!
		const students = studentsOf(flights)
		if (!busiest || flights.length > busiest.flights || (flights.length === busiest.flights && students > busiestStudents)) {
			busiest = { day, flights: flights.length }
			busiestStudents = students
		}
	}

	const all = [...byDay.values()].flat()
	return {
		flights: all.length,
		students: studentsOf(all),
		days: byDay.size,
		busiest,
		pending: all.filter(row => row.dt_presentacion == null).length,
	}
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

/** An airline's or airport's two codes, the ICAO one first: 'SKU / H2', 'SBFL / FLN'. The ICAO code alone without an IATA one. */
export function bothCodes(icao: string, iata: string | null): string {
	return iata ? `${icao} / ${iata}` : icao
}

/** The flight in both systems, with its number once: 'SKU / H2 630'. Null when the list gives no number. */
export function flightCodes(flight: GiraRow): string | null {
	return flight.numero_vuelo ? `${bothCodes(flight.aerolinea, flight.aerolinea_iata)} ${flight.numero_vuelo}` : null
}
