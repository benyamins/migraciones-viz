/*
  The app's name and its pages. The header links, each page's title area, the tab titles
  (added to the HTML files by vite.config.ts) and the index's cards all read from here, so
  each name lives in one place. Plain data without browser APIs: vite.config.ts imports it too.
*/

/** Shown in the header of every page and at the end of each tab title. */
export const APP_NAME = 'Capacidad Nuevo Pudahuel'

/**
 * The survey on the dashboard, in Google Forms (scripts/survey-form.gs builds it). Every page
 * links to it twice: from a banner at the top during the pilot (SurveyBanner.vue), and from the
 * footer (AppFooter.vue). Changing the link shows the banner again to those who closed it.
 */
export const SURVEY = {
	href: 'https://docs.google.com/forms/d/e/1FAIpQLScjS5rhwsHwJbOLGUOKR8-cedJGFokEjbwL82e695Ypcff_JA/viewform?usp=publish-editor',
	/**
	 * Screen readers hear this after the text of each link to the survey: USWDS asks that links to
	 * another site say so, and say when they open a new tab.
	 */
	external: '(sitio externo, se abre en otra pestaña)',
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
