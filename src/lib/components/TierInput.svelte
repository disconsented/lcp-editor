<script lang="ts">
	import { untrack } from 'svelte';
	import { formatTiers, parseTiers, type TierValue } from './tiers';

	interface Props {
		value: unknown;
		onchange: (value: TierValue | undefined) => void;
		label?: string;
		/** Write one number as three tiers. */
		tiered?: boolean;
		placeholder?: string;
		class?: string;
	}

	let {
		value,
		onchange,
		label,
		tiered = false,
		placeholder = '1/2/3',
		class: cls = ''
	}: Props = $props();

	// Seeded once; the effect below keeps it in step with outside changes.
	let text = $state(untrack(() => formatTiers(value)));

	// Follow outside changes, but leave the text alone while it still means the same value.
	$effect(() => {
		const outside = formatTiers(value);
		if (formatTiers(parseTiers(text, { tiered })) !== outside) text = outside;
	});

	function input(e: Event) {
		text = (e.currentTarget as HTMLInputElement).value;
		onchange(parseTiers(text, { tiered }));
	}
</script>

{#if label}
	<label class="field {cls}">
		<span>{label}</span>
		<input class="input font-mono" {placeholder} value={text} oninput={input} />
	</label>
{:else}
	<input
		class="input font-mono {cls}"
		aria-label={placeholder}
		{placeholder}
		value={text}
		oninput={input}
	/>
{/if}
