<script lang="ts">
	import { onMount } from 'svelte';
	import { openAs, partnerActs } from './api.ts';
	import Sender from '../lib/components/Sender.svelte';
	import Viewer from '../lib/components/Viewer.svelte';

	let side = $state<'viewer' | 'sender'>('viewer');

	function open(role: 'viewer' | 'sender') {
		openAs(role);
		side = role;
	}

	// One update arrives by itself, to show that the screen is live.
	onMount(() => {
		const timer = setTimeout(partnerActs, 4000);
		return () => clearTimeout(timer);
	});
</script>

<header>
	<h1>Shared Status</h1>
	<nav aria-label="Whose phone">
		<button class={{ primary: side === 'viewer' }} onclick={() => open('viewer')}>You</button>
		<button class={{ primary: side === 'sender' }} onclick={() => open('sender')}>Partner</button>
	</nav>
</header>

{#if side === 'viewer'}
	<Viewer />
	<button class="primary act" onclick={partnerActs}>Partner does something</button>
{:else}
	<Sender />
{/if}

<p class="glass muted">
	Test version. Claude plays the partner and all data is made up. LINE, Place, TikTok and Roblox
	are previews and are not connected to anything.
</p>

<style>
	nav {
		display: flex;
		gap: 0.375rem;
	}

	.act {
		position: sticky;
		bottom: 1rem;
		box-shadow: 0 4px 20px black;
	}

	p {
		margin: 0;
	}
</style>
