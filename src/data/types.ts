export type Tipo = 'llegada' | 'salida'

/** One 10-minute segment for one direction, as returned by loadPax (src/data/load.ts). */
export interface PaxRow {
	/** Local wall-clock time 'YYYY-MM-DDTHH:MM:SS', deliberately without a time zone. */
	dt_segmento: string
	tipo: Tipo
	pax: number
	pdi_npu: number
	cap_aplanada: number
	/** Aduanas y SAG channels open in the segment's hour. Arrivals only: null for departures. */
	sc_channels: number | null
	k9_channels: number | null
	/** Pórticos in the segment's hour, set by the same passengers as the channels. Null for departures. */
	porticos: number | null
	/**
	 * Where the 60 minutes that set the hour's channels and pórticos start, in minutes from the
	 * start of the hour (-30 to 30). Null for departures. See scripts/prepare.sql.
	 */
	sag_desde_min: number | null
}

/** A range of capacidad_aduanas_sag (data/reglas.json): the channels for a range of passengers per hour. */
export interface SagRule {
	pax_min: number
	/** null in the last range: no maximum */
	pax_max: number | null
	/** sc_channels + k9_channels, added by prepare.sql (the JSON doesn't repeat it) */
	channels_open: number
	sc_channels: number
	k9_channels: number
}

/** A range of porticos (data/reglas.json): the pórticos for a range of passengers per hour. */
export interface PorticoRule {
	pax_min: number
	/** null in the last range: no maximum */
	pax_max: number | null
	porticos: number
}

/** A range of avsec (data/reglas.json): the AVSEC machines for a range of passengers who leave in 10 minutes. */
export interface AvsecRule {
	pax_min: number
	/** null in the last range: no maximum */
	pax_max: number | null
	maquinas: number
}

/**
 * A student group's flight (gira de estudio) from Nuevo Pudahuel, as returned by loadGiras
 * (src/data/load.ts). International flights only: scripts/prepare-giras.sql leaves out those to
 * Chilean airports.
 */
export interface GiraRow {
	/** The flight's day, 'YYYY-MM-DD', also while its STD is pending. */
	fecha_vuelo: string
	/** Scheduled departure, local 'HH:MM'. Null while pending. */
	std_local: string | null
	/**
	 * When the group presents at the airport: the STD minus the hours in data/reglas-giras.json, as
	 * local wall-clock time 'YYYY-MM-DDTHH:MM:SS' like PaxRow's dt_segmento. On the day before
	 * for an early STD. Null while the STD is pending.
	 */
	dt_presentacion: string | null
	/** The airline's ICAO code, such as 'SKU' (Sky) or 'JAT' (JetSMART). */
	aerolinea: string
	/** Its IATA code, such as 'H2', from data/dimensiones.xlsx. Null for an airline without one. */
	aerolinea_iata: string | null
	/** Its name in data/dimensiones.xlsx, such as 'JetSMART'. */
	aerolinea_nombre: string
	/** The flight number without the airline's code, such as '630'; it can carry letters. Null for a charter without one. */
	numero_vuelo: string | null
	student_pax: number
	/** The destination's ICAO code, such as 'SBFL' (Florianópolis). Null when the list doesn't say. */
	aeropuerto_destino: string | null
	/** Its IATA code, such as 'FLN', from data/dimensiones.xlsx. Null without a destination or a code. */
	destino_iata: string | null
	/** Its city in data/dimensiones.xlsx, such as 'Florianópolis'. Null without a destination. */
	destino_ciudad: string | null
}

/** Process shown for each direction (the source's `proceso` column maps 1:1 to `tipo`). */
export const PROCESOS: Record<Tipo, string> = {
	llegada: 'Inmigración',
	salida: 'Emigración',
}

/** For values from outside, like the URL's ?proceso= */
export function isTipo(value: unknown): value is Tipo {
	return value === 'llegada' || value === 'salida'
}
