<script lang="ts">
	import '#lib/app.css';

	let { children } = $props();
</script>

<svelte:head>
	<title>Shared Status</title>
</svelte:head>

<main>{@render children()}</main>
