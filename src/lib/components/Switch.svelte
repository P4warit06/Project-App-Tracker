<script lang="ts">
	let {
		label,
		detail,
		on,
		disabled,
		toggle
	}: { label: string; detail: string; on: boolean; disabled: boolean; toggle: () => void } = $props();

	const id = $props.id();
</script>

<div class="row">
	<p>
		<strong {id}>{label}</strong><br />
		<span class="muted" id="{id}-detail">{detail}</span>
	</p>
	<button
		class="switch"
		role="switch"
		aria-checked={on}
		aria-labelledby={id}
		aria-describedby="{id}-detail"
		{disabled}
		onclick={toggle}
	></button>
</div>

<style>
	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.375rem 0;
	}

	p {
		margin: 0;
		line-height: 1.3;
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
