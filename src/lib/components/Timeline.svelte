<script lang="ts">
	import type { Feed } from '#lib/feed.svelte.ts';
	import { sourceLabel, statusLabel } from '#lib/status.ts';

	let { feed, empty }: { feed: Feed; empty: string } = $props();

	const id = $props.id();
	const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
	const day = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric' });

	function when(iso: string) {
		const date = new Date(iso);
		const today = date.toDateString() === new Date().toDateString();
		return today ? time.format(date) : `${day.format(date)}, ${time.format(date)}`;
	}
</script>

<section aria-labelledby={id} class="glass">
	<h2 {id}>Timeline</h2>
	{#if feed.loaded && feed.events.length === 0}
		<p class="muted">{empty}</p>
	{:else}
		<ol>
			{#each feed.events as event (event.id)}
				<li>
					<p>
						<strong>{statusLabel(event)}</strong>
						{#if event.source !== 'manual'}
							<span class="muted">{sourceLabel(event.source)}</span>
						{/if}
						<time class="muted" datetime={event.occurred_at}>{when(event.occurred_at)}</time>
					</p>
					{#if event.note}<p class="note">{event.note}</p>{/if}
				</li>
			{/each}
		</ol>
		{#if feed.hasMore}
			<button onclick={() => feed.loadOlder()}>Load older</button>
		{/if}
	{/if}
</section>

<style>
	ol {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	li {
		position: relative;
		padding: 0 0 1rem 1.5rem;
	}

	/* A bead on a thread: the newest bead is filled. */
	li::before {
		content: '';
		position: absolute;
		left: 0;
		top: 0.45em;
		width: 0.625rem;
		height: 0.625rem;
		box-sizing: border-box;
		border: 2px solid white;
		border-radius: 50%;
	}

	li:first-child::before {
		background: white;
	}

	li:not(:last-child)::after {
		content: '';
		position: absolute;
		left: calc(0.3125rem - 0.5px);
		top: 1.35em;
		bottom: -0.2em;
		width: 1px;
		background: rgb(255 255 255 / 0.35);
	}

	p {
		margin: 0;
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
	}

	time {
		margin-left: auto;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}

	.note {
		display: block;
		overflow-wrap: anywhere;
	}
</style>
