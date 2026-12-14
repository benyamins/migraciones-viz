<script setup lang="ts">
import AppLayout from '../components/AppLayout.vue'
import AvsecDailyView from '../components/AvsecDailyView.vue'
import AvsecDailyViewSkeleton from '../components/AvsecDailyViewSkeleton.vue'
import LoadError from '../components/LoadError.vue'
import { useGirasData } from '../composables/useGirasData'
import { usePaxData } from '../composables/usePaxData'

const { rows, updatedAt, avsecRules, loading, error } = usePaxData()
// The student groups load alongside, as on PDI: the page waits for both, so the chart doesn't
// move down when they arrive; without them, it shows the passengers and says so.
const { giras, loading: girasLoading, error: girasError } = useGirasData()
</script>

<template>
	<AppLayout page="avsec" :loading="loading || girasLoading" :updated-at="updatedAt">
		<AvsecDailyViewSkeleton v-if="loading || girasLoading" :giras="giras" />
		<LoadError v-else-if="error" :error="error" />
		<AvsecDailyView v-else :rows="rows" :rules="avsecRules" :giras="giras" :giras-error="girasError" />
	</AppLayout>
</template>
