/*
  Names and IATA codes for the ICAO codes in giras.parquet, so the student groups' details show
  both codes (ICAO / IATA: one is known in the airport, the other in the systems) and a name.
  The airlines are the ones jac-etl reads from the lists of groups (AEROLINEAS in
  src/jac_etl/etl/proyeccion_giras.py): an airline added there needs a line here too. A code
  missing here still shows, as its ICAO code alone.
*/

interface Airline {
	iata: string
	name: string
}

const AIRLINES: Record<string, Airline> = {
	ANS: { iata: 'OY', name: 'Andes Líneas Aéreas' },
	AVA: { iata: 'AV', name: 'Avianca' },
	JAT: { iata: 'JA', name: 'JetSMART' },
	LAN: { iata: 'LA', name: 'LATAM' },
	SKU: { iata: 'H2', name: 'Sky Airline' },
}

interface Airport {
	iata: string
	/** The city, as people say it in Chile */
	city: string
}

// The destinations in the lists so far, and the usual ones of the groups' trips
const AIRPORTS: Record<string, Airport> = {
	KMCO: { iata: 'MCO', city: 'Orlando' },
	KMIA: { iata: 'MIA', city: 'Miami' },
	MDPC: { iata: 'PUJ', city: 'Punta Cana' },
	MMUN: { iata: 'CUN', city: 'Cancún' },
	MPTO: { iata: 'PTY', city: 'Ciudad de Panamá' },
	SABE: { iata: 'AEP', city: 'Buenos Aires (Aeroparque)' },
	SAEZ: { iata: 'EZE', city: 'Buenos Aires (Ezeiza)' },
	SAME: { iata: 'MDZ', city: 'Mendoza' },
	SARI: { iata: 'IGR', city: 'Puerto Iguazú' },
	SAWH: { iata: 'USH', city: 'Ushuaia' },
	SAZS: { iata: 'BRC', city: 'Bariloche' },
	SBFI: { iata: 'IGU', city: 'Foz do Iguaçu' },
	SBFL: { iata: 'FLN', city: 'Florianópolis' },
	SBGL: { iata: 'GIG', city: 'Río de Janeiro' },
	SBGR: { iata: 'GRU', city: 'São Paulo' },
	SBNF: { iata: 'NVT', city: 'Navegantes (Camboriú)' },
	SBPS: { iata: 'BPS', city: 'Porto Seguro' },
	SBSV: { iata: 'SSA', city: 'Salvador de Bahía' },
	SKBO: { iata: 'BOG', city: 'Bogotá' },
	SKCG: { iata: 'CTG', city: 'Cartagena de Indias' },
	SKSP: { iata: 'ADZ', city: 'San Andrés' },
	SPJC: { iata: 'LIM', city: 'Lima' },
	SPZO: { iata: 'CUZ', city: 'Cusco' },
	SUMU: { iata: 'MVD', city: 'Montevideo' },
}

/** 'SKU' → 'Sky Airline'; an unknown code stays as it is. */
export function airlineName(icao: string): string {
	return AIRLINES[icao]?.name ?? icao
}

/** 'SKU' → 'SKU / H2'; an unknown code stays as it is. */
export function airlineCodes(icao: string): string {
	const airline = AIRLINES[icao]
	return airline ? `${icao} / ${airline.iata}` : icao
}

/** The flight in both systems: 'SKU 630 / H2 630'. Null when the list gives no number. */
export function flightCodes(icao: string, numero: string | null): string | null {
	if (!numero) return null
	const airline = AIRLINES[icao]
	return airline ? `${icao} ${numero} / ${airline.iata} ${numero}` : `${icao} ${numero}`
}

/** 'SBFL' → 'Florianópolis'; an unknown code stays as it is. */
export function airportCity(icao: string): string {
	return AIRPORTS[icao]?.city ?? icao
}

/** 'SBFL' → 'SBFL / FLN'; an unknown code stays as it is. */
export function airportCodes(icao: string): string {
	const airport = AIRPORTS[icao]
	return airport ? `${icao} / ${airport.iata}` : icao
}
