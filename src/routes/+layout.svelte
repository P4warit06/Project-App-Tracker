<script lang="ts">
	import '#lib/app.css';

	let { children } = $props();
</script>

<!-- The shapes behind the panels are what makes the glass visible. -->
<div class="liquid" aria-hidden="true"><i></i><i></i><i></i></div>

<main>{@render children()}</main>
