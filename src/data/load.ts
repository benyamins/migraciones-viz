import { decompress } from 'fzstd'
import { parquetMetadata, parquetReadObjects } from 'hyparquet'
import type { AvsecRule, GiraRow, PaxRow, PorticoRule, SagRule } from './types'

// hyparquet only decodes SNAPPY by itself; ZSTD comes from fzstd. fzstd's decompress takes an
// output buffer as its second argument, while hyparquet passes the expected length, so wrap it.
const compressors = { ZSTD: (input: Uint8Array) => decompress(input) }

/** Downloads one of the site's Parquet files, from public/data/. */
async function fetchParquet(name: string) {
	// One plain GET. For files this small, asyncBufferFromUrl would send a HEAD
	// and then read the whole file twice (footer read + row group read).
	const response = await fetch(`${import.meta.env.BASE_URL}data/${name}`)
	if (!response.ok) throw new Error(`HTTP ${response.status}`)

	const file = await response.arrayBuffer()
	// The footer describes the file, including the key-value pairs the SQL writes into it.
	// Parsing it here and handing it to parquetReadObjects avoids parsing it twice.
	const metadata = parquetMetadata(file)
	return {
		footer: (key: string) => metadata.key_value_metadata?.find(kv => kv.key === key)?.value,
		read: () => parquetReadObjects({ file, metadata, compressors }),
	}
}

/** A row of pax.parquet as hyparquet returns it: the TIMESTAMP column arrives as a Date. */
interface PaxParquetRow extends Omit<PaxRow, 'dt_segmento'> {
	dt_segmento: Date
}

export interface PaxData {
	rows: PaxRow[]
	/** When scripts/prepare.sql generated the file (undefined for files without that metadata). */
	updatedAt?: Date
	/**
	 * The rules from data/reglas.json, from the fewest passengers up (empty for files without
	 * them): capacidad_aduanas_sag and porticos, which prepare.sql applied, and avsec, which the
	 * AVSEC page applies (src/data/avsec.ts).
	 */
	sagRules: SagRule[]
	porticoRules: PorticoRule[]
	avsecRules: AvsecRule[]
}

export async function loadPax(): Promise<PaxData> {
	const { footer, read } = await fetchParquet('pax.parquet')
	// The rules are JSON, already sorted by prepare.sql
	const rules = <T>(key: string): T[] => {
		const json = footer(key)
		return json ? JSON.parse(json) as T[] : []
	}
	const updated = footer('actualizado')
	const rows = await read() as PaxParquetRow[]

	return {
		// Adapt the file's types to the plain values the rest of the app uses
		rows: rows.map(row => ({
			...row,
			// The timestamp has no time zone and hyparquet reads it as UTC, so its UTC ISO
			// text is the wall-clock time as written ('2026-02-01T00:10:00').
			dt_segmento: row.dt_segmento.toISOString().slice(0, 19),
			// DECIMAL arrives as an integer × 0.1, which adds float noise (52.400000000000006)
			pax: Math.round(row.pax * 10) / 10,
		})),
		// Written in UTC ('2026-09-29T16:34:44Z'); shown in Chile's time by PageHeader.vue
		updatedAt: updated ? new Date(updated) : undefined,
		sagRules: rules<SagRule>('sag_reglas'),
		porticoRules: rules<PorticoRule>('porticos_reglas'),
		avsecRules: rules<AvsecRule>('avsec_reglas'),
	}
}

/**
 * A row of giras.parquet as hyparquet returns it: DATE and TIMESTAMP arrive as a Date, and TIME
 * as microseconds since midnight. Null stays null.
 */
interface GiraParquetRow extends Omit<GiraRow, 'fecha_vuelo' | 'std_local' | 'dt_presentacion'> {
	fecha_vuelo: Date
	std_local: bigint | null
	dt_presentacion: Date | null
}

export interface GirasData {
	rows: GiraRow[]
	/**
	 * When jac-etl last changed the flights: scripts/prepare-giras.sql copies it from its file,
	 * so a new rule or new names don't make the groups look newer.
	 */
	updatedAt?: Date
	/** How many hours before its STD a group presents at the airport (data/reglas-giras.json). */
	presentacionHorasAntes?: number
}

/** The student groups' flights (giras de estudio), from giras.parquet. */
export async function loadGiras(): Promise<GirasData> {
	const { footer, read } = await fetchParquet('giras.parquet')
	const updated = footer('actualizado')
	const horas = footer('presentacion_horas_antes_std')
	const rows = await read() as GiraParquetRow[]

	return {
		rows: rows.map(row => ({
			...row,
			// Midnight UTC, so its UTC ISO text starts with the day as written
			fecha_vuelo: row.fecha_vuelo.toISOString().slice(0, 10),
			std_local: row.std_local == null ? null : clock(Number(row.std_local) / 60e6),
			// Like dt_segmento: no time zone and read as UTC, so the UTC text is the wall-clock time
			dt_presentacion: row.dt_presentacion?.toISOString().slice(0, 19) ?? null,
		})),
		updatedAt: updated ? new Date(updated) : undefined,
		presentacionHorasAntes: horas ? Number(horas) : undefined,
	}
}

/** Minutes since midnight as 'HH:MM'. */
function clock(minutes: number) {
	const whole = Math.floor(minutes)
	return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`
}
