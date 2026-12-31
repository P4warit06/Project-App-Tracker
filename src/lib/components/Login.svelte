<script lang="ts">
	import { signIn } from '#lib/api.ts';

	let email = $state('');
	let password = $state('');
	let busy = $state(false);
	let error = $state('');

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		error = '';
		try {
			await signIn(email, password);
		} catch {
			error = 'Could not sign in. Check your email and password.';
		}
		busy = false;
	}
</script>

<form class="glass" onsubmit={submit}>
	<h2>Sign in</h2>
	<label for="email">Email</label>
	<input id="email" type="email" bind:value={email} autocomplete="username" required />
	<label for="password">Password</label>
	<input
		id="password"
		type="password"
		bind:value={password}
		autocomplete="current-password"
		required
	/>
	{#if error}<p class="error" role="alert">{error}</p>{/if}
	<button class="primary" disabled={busy}>Sign in</button>
</form>
