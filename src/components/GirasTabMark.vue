<script setup lang="ts">
defineProps<{
	/** The browser's tooltip, such as 'Giras de estudio en este día'. */
	title: string
}>()
</script>

<template>
	<!--
		The plane after "Emigración" in the process tabs (the tabs' `trailing` slot), on a day or
		month with student groups, on both processes: the pages open on Inmigración, and the groups
		are on Emigración. The browser's tooltip (the `title`, which USWDS tooltips build on) says
		what it means, over the whole tab: `after:` covers the tab, which is `relative`. Screen
		readers hear it in the tab's name. Phones show the plane alone; Emigración says the rest.
	-->
	<span :title="title" class="flex after:absolute after:inset-0">
		<!-- blue like the giras' other planes; white on the selected tab -->
		<UIcon name="i-lucide-plane-takeoff" class="size-4 group-data-[state=inactive]:text-primary" />
		<span class="sr-only">, {{ title.charAt(0).toLowerCase() + title.slice(1) }}</span>
	</span>
</template>
