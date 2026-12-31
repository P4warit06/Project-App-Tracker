<script lang="ts">
	import { changePassword } from '#lib/api.ts';

	const MIN = 12;
	const id = $props.id();
	let password = $state('');
	let busy = $state(false);
	let message = $state('');
	let failed = $state(false);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		message = '';
		try {
			await changePassword(password);
			password = '';
			failed = false;
			message = 'Password changed. Other devices are signed out.';
		} catch {
			failed = true;
			message = 'Could not change the password. Try a different one.';
		}
		busy = false;
	}
</script>

<form class="glass" onsubmit={submit} aria-labelledby={id}>
	<h2 {id}>Change password</h2>
	<p class="muted">If someone else created your account, choose a password only you know.</p>
	<label for="{id}-new">New password, {MIN} characters or more</label>
	<input
		id="{id}-new"
		type="password"
		bind:value={password}
		minlength={MIN}
		autocomplete="new-password"
		required
	/>
	{#if message}<p class={{ error: failed }} role="status">{message}</p>{/if}
	<button disabled={busy}>Change password</button>
</form>

<style>
	p {
		margin: 0 0 0.75rem;
	}
</style>
