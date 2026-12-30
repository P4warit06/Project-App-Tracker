<script lang="ts">
	import type { Feed } from '#lib/feed.svelte.ts';
	import { statusLabel } from '#lib/status.ts';

	let { feed, empty }: { feed: Feed; empty: string } = $props();

	const format = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
</script>

<section aria-labelledby="timeline">
	<h2 id="timeline">Timeline</h2>
	{#if feed.loaded && feed.events.length === 0}
		<p class="muted">{empty}</p>
	{:else}
		<ol>
			{#each feed.events as event (event.id)}
				<li>
					<strong>{statusLabel(event.type)}</strong>
					<time class="muted" datetime={event.occurred_at}>
						{format.format(new Date(event.occurred_at))}
					</time>
					{#if event.note}<p>{event.note}</p>{/if}
				</li>
			{/each}
		</ol>
		{#if feed.hasMore}
			<button onclick={() => feed.loadOlder()}>Load older</button>
		{/if}
	{/if}
</section>
