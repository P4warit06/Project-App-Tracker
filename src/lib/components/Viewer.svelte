<script lang="ts">
	import { onMount } from 'svelte';
	import Timeline from './Timeline.svelte';
	import { onNewEvent } from '#lib/api.ts';
	import { Feed } from '#lib/feed.svelte.ts';
	import { latestPerSource, sourceLabel, statusLabel, timeAgo } from '#lib/status.ts';

	const feed = new Feed();
	const id = $props.id();
	let now = $state(Date.now());
	let latest = $derived(latestPerSource(feed.events));
	let current = $derived(latest[0]);

	onMount(() => {
		const refresh = () => {
			if (document.visibilityState !== 'visible') return;
			now = Date.now();
			feed.refresh();
		};
		refresh();

		// New updates arrive live. The timer and focus check catch pauses and deletions.
		const unsubscribe = onNewEvent(refresh);
		const timer = setInterval(refresh, 60_000);
		document.addEventListener('visibilitychange', refresh);

		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', refresh);
			unsubscribe();
		};
	});
</script>

{#if feed.error}<p class="error" role="alert">{feed.error}</p>{/if}

<section aria-labelledby={id} class="glass now">
	<h2 {id}>{current && current.source !== 'manual' ? sourceLabel(current.source) : 'Now'}</h2>
	<div aria-live="polite">
		{#if current}
			<p class="status">{statusLabel(current)}</p>
			{#if current.note}<p class="note">{current.note}</p>{/if}
			<p class="muted">{timeAgo(current.occurred_at, now)}</p>
		{:else if feed.loaded}
			<p class="muted">No status to show.</p>
		{:else}
			<p class="muted">Loading…</p>
		{/if}
	</div>
</section>

{#if latest.length > 1}
	<ul>
		{#each latest.slice(1) as event (event.source)}
			<li class="glass">
				<h3 class="muted">{sourceLabel(event.source)}</h3>
				<p class="value">{statusLabel(event)}</p>
				{#if event.note}<p class="note">{event.note}</p>{/if}
				<p class="muted">{timeAgo(event.occurred_at, now)}</p>
			</li>
		{/each}
	</ul>
{/if}

<Timeline {feed} empty="Nothing here yet." />

<style>
	p,
	h3 {
		margin: 0;
	}

	.now {
		min-height: 13rem;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
	}

	.status {
		font-size: clamp(3rem, 16vw, 4.5rem);
		font-weight: 700;
		letter-spacing: -0.04em;
		line-height: 1;
		margin-bottom: 0.5rem;
	}

	.note {
		overflow-wrap: anywhere;
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
	}

	li {
		padding: 1rem;
	}

	h3 {
		font-size: 0.875rem;
		font-weight: 500;
	}

	.value {
		font-size: 1.25rem;
		font-weight: 650;
	}
</style>
