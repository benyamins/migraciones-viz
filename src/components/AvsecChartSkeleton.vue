<script setup lang="ts">
import ChartSkeleton from './ChartSkeleton.vue'

// The async chart's props (rows, rules...) also reach this placeholder: only its class is used
defineOptions({ inheritAttrs: false })
</script>

<template>
	<!-- AvsecChart's legend: Pasajeros (eje derecho), Por intervalo, Modelo aplanado -->
	<ChartSkeleton :legend="['w-48', 'w-28', 'w-36']" :class="$attrs.class" />
</template>
