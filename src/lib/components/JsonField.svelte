<script lang="ts">
	import { untrack } from 'svelte';
	/** Edits any JSON value as text. Used for fields with no dedicated form yet. */
	interface Props {
		value: unknown;
		onchange: (value: unknown) => void;
		label?: string;
		rows?: number;
	}

	let { value, onchange, label, rows = 6 }: Props = $props();
	const show = (v: unknown) => (v === undefined ? '' : JSON.stringify(v, null, 2));
	let text = $state(untrack(() => show(value)));
	let error = $state('');

	$effect(() => {
		const outside = show(value);
		let same: boolean;
		try {
			same = show(text.trim() ? JSON.parse(text) : undefined) === outside;
		} catch {
			same = false;
		}
		if (!same && !error) text = outside;
	});

	function input(e: Event) {
		text = (e.currentTarget as HTMLTextAreaElement).value;
		if (!text.trim()) {
			error = '';
			return onchange(undefined);
		}
		try {
			const parsed = JSON.parse(text);
			error = '';
			onchange(parsed);
		} catch (err) {
			error = (err as Error).message;
		}
	}
</script>

<label class="field">
	{#if label}<span>{label}</span>{/if}
	<textarea class="textarea font-mono text-xs" {rows} value={text} oninput={input}></textarea>
	{#if error}<small class="text-error-500">{error}</small>{/if}
</label>
