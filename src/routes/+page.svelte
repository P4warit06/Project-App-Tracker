<script lang="ts">
	import { onMount } from 'svelte';
	import Login from '#lib/components/Login.svelte';
	import Sender from '#lib/components/Sender.svelte';
	import Viewer from '#lib/components/Viewer.svelte';
	import { supabase } from '#lib/supabase.ts';

	// undefined: still checking. null: signed out.
	let userId = $state<string | null>();
	let role = $state<'viewer' | 'sender'>();
	let error = $state('');

	onMount(() => {
		// Keep this callback synchronous: awaiting Supabase calls inside it can deadlock.
		const { data } = supabase.auth.onAuthStateChange((_event, session) => {
			userId = session?.user.id ?? null;
		});
		return () => data.subscription.unsubscribe();
	});

	$effect(() => {
		role = undefined;
		error = '';
		if (userId) loadRole(userId);
	});

	async function loadRole(id: string) {
		const result = await supabase.from('profiles').select('role').eq('user_id', id).maybeSingle();
		if (id !== userId) return;
		if (result.error) error = 'Could not load your account. Reload to try again.';
		else if (!result.data) error = 'This account has not been set up for the app.';
		else role = result.data.role;
	}
</script>

<header>
	<h1>Shared Status</h1>
	{#if userId}
		<button onclick={() => supabase.auth.signOut()}>Sign out</button>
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
