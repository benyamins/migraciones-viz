/*
  The app's name and its pages. The header links, each page's title area, the tab titles
  (added to the HTML files by vite.config.ts) and the index's cards all read from here, so
  each name lives in one place. Plain data without browser APIs: vite.config.ts imports it too.
*/

/** Shown in the header of every page and at the end of each tab title. */
export const APP_NAME = 'Capacidad Nuevo Pudahuel'

/**
 * The survey on the dashboard, in Google Forms. The header links to it from every page, left of
 * the color mode toggle. scripts/survey-form.gs builds the form.
 */
export const SURVEY = {
	href: 'https://docs.google.com/forms/d/e/1FAIpQLScjS5rhwsHwJbOLGUOKR8-cedJGFokEjbwL82e695Ypcff_JA/viewform?usp=publish-editor',
	/** Button text from md up, led by a verb as USWDS asks. Below md the button shows only an icon. */
	label: 'Responder encuesta',
	/**
	 * The button's name for screen readers. It starts with the visible text, and ends as USWDS's
	 * external links do: another site, in a new tab.
	 */
	name: 'Responder encuesta sobre el tablero (sitio externo, se abre en otra pestaña)',
}

export interface Page {
	/** The page's HTML file, in the project root. */
	file: string
	/**
	 * Relative link, so the site works at a domain's root and under /dashboard-capacidad-amb/.
	 * GitHub Pages serves pdi.html at `pdi`. Never end a link with '/': GitHub Pages would
	 * look for pdi/index.html and answer 404.
	 */
	href: string
	/** Link text in the header. */
	label: string
	/** The page's h1, and the start of its tab title. */
	title: string
	/** One sentence under the h1, also the page's meta description. */
	description: string
}

// The header lists the links in this order: most used first (USWDS: "Present links in priority order").
export const PAGES = {
	pasajeros: {
		file: 'index.html',
		href: './',
		label: 'Pasajeros',
		title: 'Flujo de pasajeros',
		description: 'Pasajeros proyectados por hora en el control migratorio.',
	},
	pdi: {
		file: 'pdi.html',
		href: './pdi',
		label: 'PDI',
		title: 'Capacidad PDI',
		description: 'Casetas proyectadas (NPU/PDI) y capacidad propuesta, en intervalos de 10 minutos.',
	},
	aduanasSag: {
		file: 'aduanas-sag.html',
		href: './aduanas-sag',
		label: 'Aduanas y SAG',
		title: 'Capacidad Aduanas y SAG',
		description: 'Canales (SC y K9) y pórticos según los pasajeros que llegan cada hora, en intervalos de 10 minutos.',
	},
	avsec: {
		file: 'avsec.html',
		href: './avsec',
		label: 'AVSEC',
		title: 'Máquinas AVSEC',
		description: 'Máquinas del control de seguridad según los pasajeros que salen, en intervalos de 10 minutos.',
	},
} as const satisfies Record<string, Page>

export type PageId = keyof typeof PAGES
