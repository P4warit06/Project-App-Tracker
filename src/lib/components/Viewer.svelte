<script lang="ts">
	import { onMount } from 'svelte';
	import Timeline from './Timeline.svelte';
	import { Feed } from '#lib/feed.svelte.ts';
	import { statusLabel, timeAgo } from '#lib/status.ts';
	import { supabase } from '#lib/supabase.ts';

	const feed = new Feed();
	let now = $state(Date.now());
	let current = $derived(feed.events[0]);

	onMount(() => {
		const refresh = () => {
			if (document.visibilityState !== 'visible') return;
			now = Date.now();
			feed.refresh();
		};
		refresh();

		// New updates arrive live. The timer and focus check catch pauses and deletions.
		const channel = supabase
			.channel('events')
			.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'events' }, refresh)
			.subscribe();
		const timer = setInterval(refresh, 60_000);
		document.addEventListener('visibilitychange', refresh);

		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', refresh);
			supabase.removeChannel(channel);
		};
	});
</script>

{#if feed.error}<p class="error" role="alert">{feed.error}</p>{/if}

<section aria-labelledby="now" class="card">
	<h2 id="now">Now</h2>
	{#if current}
		<p class="status">{statusLabel(current.type)}</p>
		{#if current.note}<p>{current.note}</p>{/if}
		<p class="muted">updated {timeAgo(current.occurred_at, now)}</p>
	{:else if feed.loaded}
		<p class="muted">No status to show.</p>
	{:else}
		<p class="muted">Loading…</p>
	{/if}
</section>

<Timeline {feed} empty="Nothing here yet." />
