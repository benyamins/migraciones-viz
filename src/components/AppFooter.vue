<script setup lang="ts">
import { SURVEY } from '../site'
</script>

<template>
	<!--
		The survey's lasting place: the end of every page. VA.gov moved its feedback button here
		from the side of the window, and got many more answers; GOV.UK puts its Feedback component
		just before the footer. As GOV.UK asks, it says what we ask for and why (the heading), and
		how long it takes. It doesn't mention the pilot, so it can stay when the pilot ends.
	-->
	<footer class="border-t border-default bg-default">
		<div class="mx-auto max-w-[87.5rem] px-4 py-8 sm:px-6">
			<h2 class="text-lg font-bold text-highlighted">Ayúdanos a mejorar el tablero</h2>
			<p class="mt-1 max-w-prose text-muted">Son 5 preguntas, toma 1 minuto y es anónima.</p>
			<!--
				A link styled as a button: the page's one call to action down here. It opens another
				site in a new tab, so the external-link icon and the hidden text, as in the banner.
				The id tells this link's clicks from the banner's in GA.
			-->
			<UButton
				id="encuesta-pie"
				:to="SURVEY.href"
				target="_blank"
				trailing-icon="i-lucide-external-link"
				size="lg"
				class="mt-4"
				:ui="{ trailingIcon: 'size-4' }"
			>
				<!-- the space before the hidden text stays outside it: Vue drops a tag's leading space -->
				Responder la encuesta <span class="sr-only">{{ SURVEY.external }}</span>
			</UButton>
		</div>
	</footer>
</template>
