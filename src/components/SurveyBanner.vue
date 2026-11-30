<script setup lang="ts">
import { ref } from 'vue'
import { SURVEY } from '../site'

const emit = defineEmits<{
	/** The banner closed: the layout moves the focus on, so keyboard users keep their place. */
	closed: []
}>()

/*
  Closing the banner, or opening the survey from it, hides it for good in this browser. The
  browser keeps the survey's link, so a new survey (a new link in SURVEY) shows the banner again.
  Opening the survey leaves the banner on screen until the next page, so nothing vanishes under
  the pointer. If the browser blocks storage, the banner closes for the page on screen only.
*/
const KEY = 'survey-banner-closed'

function closedBefore() {
	try {
		return localStorage.getItem(KEY) === SURVEY.href
	}
	catch {
		return false
	}
}

function remember() {
	try {
		localStorage.setItem(KEY, SURVEY.href)
	}
	catch {
		// storage blocked: the banner comes back on the next page
	}
}

const open = ref(!closedBefore())

function close() {
	remember()
	open.value = false
	emit('closed')
}
</script>

<template>
	<!--
		An invitation during the pilot, at the top of every page so it's seen. Not a USWDS site
		alert: those are for critical notices (such as data that failed to update), and a survey in
		their colors and icon would teach people to skip them. So the primary color's lightest step,
		and no icon. The aria-label puts it in the landmarks menu, as USWDS asks of site alerts.
		It says what we ask, why, and how long it takes: people answer more when they know.
	-->
	<section
		v-if="open"
		aria-label="Invitación a la encuesta"
		class="border-b border-gob-100 bg-gob-50 dark:border-gob-900 dark:bg-gob-950"
	>
		<div class="mx-auto flex max-w-[87.5rem] items-center gap-3 px-4 py-1 sm:px-6">
			<p class="min-w-0 flex-1 py-1.5 text-sm">
				Ayúdanos a mejorar el tablero:
				<!--
					A link to another site, so USWDS's rules for those: the external-link icon after
					the text (kept on the last word's line), rel="noreferrer", and a new tab that screen
					readers hear about. The id tells this link's clicks from the footer's in GA.
				-->
				<a
					id="encuesta-aviso"
					:href="SURVEY.href"
					target="_blank"
					rel="noopener noreferrer"
					class="rounded-xs font-semibold text-primary underline underline-offset-2 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:text-gob-300"
					@click="remember"
				>
					<!-- the space before the hidden text stays outside it: Vue drops a tag's leading space -->
					danos tu opinión en 1&nbsp;<span class="whitespace-nowrap">minuto<UIcon name="i-lucide-external-link" class="ms-1 inline size-3.5 align-[-0.125em]" /></span> <span class="sr-only">{{ SURVEY.external }}</span>
				</a>
			</p>
			<!--
				The text shows from sm up. On phones the button is a 44px square with the ×, and the
				text stays as its name for screen readers.
			-->
			<UButton
				label="No volver a mostrar"
				trailing-icon="i-lucide-x"
				color="neutral"
				variant="ghost"
				class="shrink-0 justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-sm:size-11"
				:ui="{ label: 'max-sm:sr-only' }"
				@click="close"
			/>
		</div>
	</section>
</template>
