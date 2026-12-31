<script lang="ts">
	import { onMount } from 'svelte';
	import Login from './Login.svelte';
	import Sender from './Sender.svelte';
	import Viewer from './Viewer.svelte';
	import { getRole, onSession, signOut, type Role } from '#lib/api.ts';

	// undefined: still checking. null: signed out.
	let userId = $state<string | null>();
	let role = $state<Role>();
	let error = $state('');

	onMount(() => onSession((id) => (userId = id)));

	$effect(() => {
		role = undefined;
		error = '';
		if (userId) loadRole(userId);
	});

	async function loadRole(id: string) {
		try {
			const found = await getRole(id);
			if (id !== userId) return;
			if (found) role = found;
			else error = 'This account has not been set up for the app.';
		} catch {
			if (id === userId) error = 'Could not load your account. Reload to try again.';
		}
	}
</script>

<header>
	<h1>Shared Status</h1>
	{#if userId}
		<button onclick={signOut}>Sign out</button>
	{/if}
</header>

{#if userId === null}
	<Login />
{:else if error}
	<p class="error" role="alert">{error}</p>
{:else if role === 'viewer'}
	<Viewer />
{:else if role === 'sender'}
	<Sender />
{:else}
	<p class="muted">Loading…</p>
{/if}
