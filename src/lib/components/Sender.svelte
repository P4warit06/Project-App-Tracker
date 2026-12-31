<script lang="ts">
	import { onMount } from 'svelte';
	import Connections from './Connections.svelte';
	import Password from './Password.svelte';
	import Switch from './Switch.svelte';
	import Timeline from './Timeline.svelte';
	import {
		deleteEvent,
		listShared,
		pauseAll,
		sendStatus,
		setSharing,
		stopSharing
	} from '#lib/api.ts';
	import { Feed } from '#lib/feed.svelte.ts';
	import { NOTE_MAX, SOURCES, STATUSES, type StatusType } from '#lib/status.ts';

	const feed = new Feed();
	const id = $props.id();
	// undefined until loaded, so the page never claims "off" while it does not know.
	let shared = $state<string[]>();
	let note = $state('');
	let busy = $state(false);
	let confirming = $state(false);
	let error = $state('');
	// Changes when everything is erased, so the connection list reloads.
	let erased = $state(0);

	onMount(() => {
		load();
		feed.refresh();
	});

	async function load() {
		try {
			shared = await listShared();
		} catch {
			error = 'Could not load your sharing settings. Reload to try again.';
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

	const NOT_CHANGED = 'Could not change sharing. Check your connection and try again.';

	const toggle = (source: string) =>
		change(() => setSharing(source, !shared?.includes(source)), NOT_CHANGED);

	const pause = () => change(pauseAll, NOT_CHANGED);

	const send = (type: StatusType) =>
		change(async () => {
			await sendStatus(type, note.trim());
			note = '';
		}, 'Not sent. Check your connection and try again.');

	const removeLatest = () =>
		change(() => deleteEvent(feed.events[0].id), 'Could not delete. Try again.');

	const stop = () =>
		change(async () => {
			await stopSharing();
			erased++;
		}, 'Could not stop sharing. Try again.');
</script>

{#if error || feed.error}<p class="error" role="alert">{error || feed.error}</p>{/if}

{#if shared === undefined}
	<p class="muted">Loading…</p>
{:else}
	<section aria-labelledby="{id}-sharing" class="glass">
		<h2 id="{id}-sharing">What you share</h2>
		{#each Object.entries(SOURCES) as [source, { label, shares }] (source)}
			<Switch
				{label}
				detail={shares}
				on={shared.includes(source)}
				disabled={busy}
				toggle={() => toggle(source)}
			/>
		{/each}
		{#if shared.length}
			<button class="wide" disabled={busy} onclick={pause}>Pause all</button>
		{/if}
		<p class="muted">
			Your viewer sees nothing from a source that is off, and gets no alert when you switch it
			off. Whoever manages this app's database can read stored updates there. Deleting removes
			them.
		</p>
	</section>

	{#if shared.includes('manual')}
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

	{#key erased}<Connections />{/key}

	<Password />

	<section aria-labelledby="{id}-delete" class="glass">
		<h2 id="{id}-delete">Delete</h2>
		<div class="buttons">
			<button disabled={busy || !feed.events.length} onclick={removeLatest}>Delete latest</button>
			{#if confirming}
				<button class="primary" disabled={busy} onclick={stop}>Yes, delete all</button>
			{:else}
				<button disabled={busy} onclick={() => (confirming = true)}>Delete all</button>
			{/if}
		</div>
		{#if confirming}
			<p role="status">
				This switches everything off, deletes everything you sent, and removes your Shortcut
				token and LINE link.
			</p>
		{/if}
	</section>
{/if}

<style>
	p {
		margin: 0.75rem 0 0;
	}

	.wide {
		width: 100%;
		margin-top: 0.75rem;
	}

	.buttons {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.5rem;
	}

	label {
		margin-top: 1rem;
	}
</style>
