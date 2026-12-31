<script lang="ts">
	import { onMount } from 'svelte';
	import {
		createLineCode,
		createToken,
		getConnections,
		INGEST_URL,
		removeToken,
		renewToken,
		unlinkLine,
		type Connections
	} from '#lib/api.ts';

	const id = $props.id();
	const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
	const day = (iso: string) => date.format(new Date(iso));

	let connections = $state<Connections>();
	// Shown once, and gone when the page is left.
	let token = $state('');
	let code = $state('');
	let busy = $state(false);
	let error = $state('');
	let expired = $derived(
		!!connections?.token && Date.parse(connections.token.expires_at) <= Date.now()
	);

	onMount(() => {
		load();
		// Comes back from LINE or Shortcuts: show whether the link worked.
		const refresh = () => document.visibilityState === 'visible' && load();
		document.addEventListener('visibilitychange', refresh);
		return () => document.removeEventListener('visibilitychange', refresh);
	});

	async function load() {
		try {
			connections = await getConnections();
			if (connections.line) code = '';
		} catch {
			error = 'Could not load your connections. Reload to try again.';
		}
	}

	async function run(action: () => Promise<unknown>) {
		busy = true;
		error = '';
		try {
			await action();
		} catch {
			error = 'That did not work. Check your connection and try again.';
		}
		await load();
		busy = false;
	}

	const newToken = () => run(async () => (token = await createToken()));
	const dropToken = () =>
		run(async () => {
			await removeToken();
			token = '';
		});
	const newCode = () => run(async () => (code = await createLineCode()));
</script>

<section aria-labelledby={id} class="glass">
	<h2 {id}>Connected now</h2>
	{#if error}<p class="error" role="alert">{error}</p>{/if}

	{#if connections}
		<h3>iPhone Shortcuts</h3>
		{#if connections.token}
			<p>
				{expired ? 'Stopped working' : 'Works until'}
				{day(connections.token.expires_at)}. Created {day(connections.token.created_at)}.
			</p>
			<div class="buttons">
				<button disabled={busy} onclick={() => run(renewToken)}>Renew 30 days</button>
				<button disabled={busy} onclick={dropToken}>Remove</button>
			</div>
		{:else}
			<p>Not connected. Needed for Place, TikTok and Roblox.</p>
			<button disabled={busy} onclick={newToken}>Create token</button>
		{/if}

		{#if token}
			<p>Copy this token now. It is not shown again, and anyone who has it can post as you.</p>
			<code>{token}</code>
		{/if}

		<details>
			<summary>How to set up a Shortcut</summary>
			<ol>
				<li>In Shortcuts, open Automation, tap +, then App. Choose Roblox and Is Opened.</li>
				<li>Choose Run Immediately, and leave Notify When Run on.</li>
				<li>Optional: add Ask for Input with the question "Which game?".</li>
				<li>Add Get Contents of URL with this address: <code>{INGEST_URL}</code></li>
				<li>Set Method to POST. Add a header named <code>x-ingest-token</code> with your token.</li>
				<li>
					Set Request Body to JSON and add the text fields <code>source</code>,
					<code>type</code> and, if you like, <code>note</code>.
				</li>
			</ol>
			<table>
				<thead><tr><th>When</th><th>source</th><th>type</th></tr></thead>
				<tbody>
					<tr><td>Roblox opened</td><td>roblox</td><td>playing</td></tr>
					<tr><td>Roblox closed</td><td>roblox</td><td>stopped</td></tr>
					<tr><td>TikTok opened</td><td>tiktok</td><td>opened</td></tr>
					<tr><td>TikTok closed</td><td>tiktok</td><td>closed</td></tr>
					<tr><td>Arrive</td><td>place</td><td>arrived</td></tr>
					<tr><td>Leave</td><td>place</td><td>left</td></tr>
				</tbody>
			</table>
			<p>For a place, put the name you want shown, such as School, in note.</p>
		</details>

		<h3>LINE group</h3>
		{#if connections.line}
			<p>Linked {day(connections.line.linked_at)}. Only your messages in that group count.</p>
			<button disabled={busy} onclick={() => run(unlinkLine)}>Unlink LINE</button>
		{:else if code}
			<p>Within 10 minutes, send this in the group that has the bot, then come back here:</p>
			<code>link {code}</code>
		{:else}
			<p>Not linked.</p>
			<button disabled={busy} onclick={newCode}>Create link code</button>
		{/if}
	{:else if !error}
		<p class="muted">Loading…</p>
	{/if}
</section>

<style>
	h3 {
		font-size: 1rem;
		margin: 1.25rem 0 0;
	}

	h2 + h3 {
		margin-top: 0;
	}

	p {
		margin: 0.25rem 0 0.75rem;
	}

	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	code {
		overflow-wrap: anywhere;
		-webkit-user-select: all;
		user-select: all;
		background: rgb(0 0 0 / 0.55);
		border-radius: 0.375rem;
		padding: 0.125rem 0.375rem;
	}

	details {
		margin-top: 0.75rem;
	}

	summary {
		min-height: 44px;
		line-height: 44px;
		font-weight: 600;
		cursor: pointer;
	}

	ol {
		margin: 0;
		padding-left: 1.25rem;
	}

	li {
		margin-bottom: 0.5rem;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		margin: 0.75rem 0;
	}

	th,
	td {
		text-align: left;
		padding: 0.25rem 0.5rem 0.25rem 0;
		border-bottom: 1px solid rgb(255 255 255 / 0.2);
	}
</style>
