<script lang="ts">
	import { onMount } from 'svelte';
	import Timeline from './Timeline.svelte';
	import { Feed } from '#lib/feed.svelte.ts';
	import { NOTE_MAX, STATUSES, type StatusType } from '#lib/status.ts';
	import { supabase } from '#lib/supabase.ts';

	const feed = new Feed();
	// undefined until loaded, so the page never claims "off" while it does not know.
	let sharing = $state<boolean>();
	let note = $state('');
	let busy = $state(false);
	let error = $state('');

	onMount(() => {
		load();
		feed.refresh();
	});

	async function load() {
		const result = await supabase
			.from('share_settings')
			.select('enabled')
			.eq('source', 'manual')
			.maybeSingle();
		if (result.error) error = 'Could not load your sharing setting. Reload to try again.';
		else sharing = result.data?.enabled ?? false;
	}

	/** Runs one change, blocks double taps, then shows what the database now holds. */
	async function change(action: () => PromiseLike<{ error: unknown }>, failure: string) {
		busy = true;
		error = '';
		const result = await action();
		if (result.error) error = failure;
		await Promise.all([load(), feed.refresh()]);
		busy = false;
		return !result.error;
	}

	function setSharing(enabled: boolean) {
		return change(
			() =>
				supabase
					.from('share_settings')
					.upsert({ source: 'manual', enabled }, { onConflict: 'sender_id,source' }),
			'Could not change sharing. Check your connection and try again.'
		);
	}

	async function send(type: StatusType) {
		const sent = await change(
			() =>
				supabase
					.from('events')
					.insert({ source: 'manual', type, note: note.trim() || null }),
			'Not sent. Check your connection and try again.'
		);
		if (sent) note = '';
	}

	function remove(id: number) {
		return change(() => supabase.from('events').delete().eq('id', id), 'Could not delete.');
	}

	function stopSharing() {
		if (!confirm('Turn sharing off and delete everything you sent?')) return;
		return change(() => supabase.rpc('stop_sharing'), 'Could not stop sharing. Try again.');
	}
</script>

{#if error || feed.error}<p class="error" role="alert">{error || feed.error}</p>{/if}

{#if sharing === undefined}
	<p class="muted">Loading…</p>
{:else}
	<section aria-labelledby="sharing" class="card">
		<h2 id="sharing">Sharing is {sharing ? 'on' : 'off'}</h2>
		<p class="muted">
			{sharing
				? 'Your viewer can see the updates below.'
				: 'Your viewer sees nothing. No alert is sent when you pause.'}
		</p>
		<button disabled={busy} onclick={() => setSharing(!sharing)}>
			{sharing ? 'Pause sharing' : 'Turn sharing on'}
		</button>
		<p class="muted">
			Whoever manages this app's database can read stored updates there, even while paused.
			Deleting removes them.
		</p>
	</section>

	{#if sharing}
		<section aria-labelledby="send" class="card">
			<h2 id="send">Send a status</h2>
			<label for="note">Note (optional)</label>
			<input id="note" bind:value={note} maxlength={NOTE_MAX} autocomplete="off" />
			<div class="buttons">
				{#each STATUSES as status (status.type)}
					<button class="primary" disabled={busy} onclick={() => send(status.type)}>
						{status.label}
					</button>
				{/each}
			</div>
		</section>
	{/if}

	<Timeline {feed} empty="You have not sent anything." />

	{#if feed.events.length}
		<section aria-labelledby="manage">
			<h2 id="manage">Manage</h2>
			<div class="buttons">
				<button disabled={busy} onclick={() => remove(feed.events[0].id)}>Delete latest</button>
				<button disabled={busy} onclick={stopSharing}>Stop sharing and delete all</button>
			</div>
		</section>
	{/if}
{/if}
