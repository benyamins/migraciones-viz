<script setup lang="ts">
import AppLayout from '../components/AppLayout.vue'
import LoadError from '../components/LoadError.vue'
import MonthlyView from '../components/MonthlyView.vue'
import MonthlyViewSkeleton from '../components/MonthlyViewSkeleton.vue'
import { pageHref } from '../composables/selectedDay'
import { useGirasData } from '../composables/useGirasData'
import { usePaxData } from '../composables/usePaxData'
import { PAGES } from '../site'

const { rows, updatedAt, loading, error } = usePaxData()
// The student groups load alongside (2-3 KB), as on PDI. The page waits for both, so the cards
// don't move when their card arrives; without them, it shows the passengers and says so.
const { giras, loading: girasLoading, error: girasError } = useGirasData()

// The other pages, explained for first-time visitors. The links carry the selected day, as the header's do.
const others = [
	{ page: PAGES.pdi, cta: 'Ver PDI' },
	{ page: PAGES.aduanasSag, cta: 'Ver Aduanas y SAG' },
	{ page: PAGES.avsec, cta: 'Ver AVSEC' },
]
</script>

<template>
	<AppLayout page="pasajeros" :loading="loading || girasLoading" :updated-at="updatedAt">
		<MonthlyViewSkeleton v-if="loading || girasLoading" :giras="giras" />
		<LoadError v-else-if="error" :error="error" />
		<MonthlyView v-else :rows="rows" :giras="giras" :giras-error="girasError" />

		<!-- A USWDS card group: two columns on tablets, three from desktop up -->
		<ul class="mt-4 grid gap-4 sm:mt-6 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
			<li
				v-for="{ page, cta } in others"
				:key="page.file"
				class="flex flex-col items-start border-y border-default bg-default p-4 shadow-xs sm:rounded-lg sm:border-x sm:p-6"
			>
				<h2 class="text-lg font-bold text-highlighted">{{ page.title }}</h2>
				<p class="mt-1 text-sm text-muted">{{ page.description }}</p>
				<a
					:href="pageHref(page)"
					class="mt-3 inline-flex items-center gap-1.5 rounded-xs font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
				>
					{{ cta }}
					<UIcon name="i-lucide-arrow-right" class="size-4" />
				</a>
			</li>
		</ul>
	</AppLayout>
</template>
