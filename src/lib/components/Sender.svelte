<script lang="ts">
	import { onMount } from 'svelte';
	import Timeline from './Timeline.svelte';
	import { deleteEvent, isSharing, sendStatus, setSharing, stopSharing } from '#lib/api.ts';
	import { Feed } from '#lib/feed.svelte.ts';
	import { NOTE_MAX, STATUSES, type StatusType } from '#lib/status.ts';

	const feed = new Feed();
	const id = $props.id();
	// undefined until loaded, so the page never claims "off" while it does not know.
	let sharing = $state<boolean>();
	let note = $state('');
	let busy = $state(false);
	let confirming = $state(false);
	let error = $state('');

	onMount(() => {
		load();
		feed.refresh();
	});

	async function load() {
		try {
			sharing = await isSharing();
		} catch {
			error = 'Could not load your sharing setting. Reload to try again.';
		}
	}

	/** Runs one change, blocks double taps, then shows what the database now holds. */
	async function change(action: () => Promise<void>, failure: string) {
		busy = true;
		confirming = false;
		error = '';
		try {
			await action();
		} catch {
			error = failure;
		}
		await Promise.all([load(), feed.refresh()]);
		busy = false;
	}

	const toggle = () =>
		change(
			() => setSharing(!sharing),
			'Could not change sharing. Check your connection and try again.'
		);

	const send = (type: StatusType) =>
		change(async () => {
			await sendStatus(type, note.trim());
			note = '';
		}, 'Not sent. Check your connection and try again.');

	const removeLatest = () =>
		change(() => deleteEvent(feed.events[0].id), 'Could not delete. Try again.');

	const stop = () => change(stopSharing, 'Could not stop sharing. Try again.');
</script>

{#if error || feed.error}<p class="error" role="alert">{error || feed.error}</p>{/if}

{#if sharing === undefined}
	<p class="muted">Loading…</p>
{:else}
	<section aria-labelledby="{id}-sharing" class="glass">
		<div class="row">
			<h2 id="{id}-sharing">Sharing is {sharing ? 'on' : 'off'}</h2>
			<button
				class="switch"
				role="switch"
				aria-checked={sharing}
				aria-label="Share my status"
				disabled={busy}
				onclick={toggle}
			></button>
		</div>
		<p class="muted">
			{sharing
				? 'Your viewer can see the updates below.'
				: 'Your viewer sees nothing. No alert is sent when you pause.'}
			Whoever manages this app's database can read stored updates there, even while paused.
			Deleting removes them.
		</p>
	</section>

	{#if sharing}
		<section aria-labelledby="{id}-send" class="glass">
			<h2 id="{id}-send">Send a status</h2>
			<div class="buttons">
				{#each STATUSES as status (status.type)}
					<button disabled={busy} onclick={() => send(status.type)}>{status.label}</button>
				{/each}
			</div>
			<label for="{id}-note">Note, sent with the status (optional)</label>
			<input id="{id}-note" bind:value={note} maxlength={NOTE_MAX} autocomplete="off" />
		</section>
	{/if}

	<Timeline {feed} empty="You have not sent anything." />

	{#if feed.events.length}
		<div class="buttons">
			<button disabled={busy} onclick={removeLatest}>Delete latest</button>
			{#if confirming}
				<button class="primary" disabled={busy} onclick={stop}>Yes, delete all</button>
			{:else}
				<button disabled={busy} onclick={() => (confirming = true)}>Stop and delete all</button>
			{/if}
		</div>
		{#if confirming}
			<p role="status">This turns sharing off and deletes everything you sent.</p>
		{/if}
	{/if}
{/if}

<style>
	p {
		margin: 0;
	}

	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.row h2 {
		margin: 0;
	}

	.buttons {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.5rem;
	}

	label {
		margin-top: 1rem;
	}

	/* The visible track is 32px tall inside a 44px tap area. */
	.switch {
		flex: none;
		width: 3.5rem;
		padding: 0;
		border: 0;
		background: none;
		box-shadow: none;
		position: relative;
	}

	.switch::before,
	.switch::after {
		content: '';
		position: absolute;
		border-radius: 1rem;
	}

	.switch::before {
		inset: 6px 0;
		background: rgb(255 255 255 / 0.2);
		box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.5);
	}

	.switch::after {
		top: 9px;
		left: 3px;
		width: 1.625rem;
		height: 1.625rem;
		background: white;
		transition: transform 0.2s;
	}

	.switch[aria-checked='true']::before {
		background: white;
	}

	.switch[aria-checked='true']::after {
		background: black;
		transform: translateX(1.5rem);
	}

	@media (prefers-reduced-motion: reduce) {
		.switch::after {
			transition: none;
		}
	}
</style>
