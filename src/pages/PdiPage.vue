<script setup lang="ts">
import AppLayout from '../components/AppLayout.vue'
import DailyView from '../components/DailyView.vue'
import DailyViewSkeleton from '../components/DailyViewSkeleton.vue'
import LoadError from '../components/LoadError.vue'
import { useGirasData } from '../composables/useGirasData'
import { usePaxData } from '../composables/usePaxData'

const { rows, updatedAt, loading, error } = usePaxData()
// The student groups load alongside (2-3 KB). The page waits for both, so the chart doesn't
// move down when they arrive; without them, it shows the passengers and says so.
const { giras, loading: girasLoading, error: girasError } = useGirasData()
</script>

<template>
	<AppLayout page="pdi" :loading="loading || girasLoading" :updated-at="updatedAt">
		<DailyViewSkeleton v-if="loading || girasLoading" :giras="giras" />
		<LoadError v-else-if="error" :error="error" />
		<DailyView v-else :rows="rows" :giras="giras" :giras-error="girasError" />
	</AppLayout>
</template>
