<script setup lang="ts">
import type { GirasForDay } from '../data/giras'
import ChartSkeleton from './ChartSkeleton.vue'

// The async chart's props (rows, rules...) also reach this placeholder: only its class and the
// student groups are used
defineOptions({ inheritAttrs: false })

defineProps<{
	/** AvsecChart's student groups: the placeholder holds the place of their strip. */
	giras?: GirasForDay
}>()
</script>

<template>
	<!-- AvsecChart's legend: Pasajeros (eje derecho), Por intervalo, Modelo aplanado -->
	<ChartSkeleton :legend="['w-48', 'w-28', 'w-36']" :giras="giras" :class="$attrs.class" />
</template>
