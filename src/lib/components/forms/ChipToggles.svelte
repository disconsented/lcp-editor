<script lang="ts">
	interface Props {
		value: string[] | undefined;
		options: string[];
		onchange: (value: string[] | undefined) => void;
		label?: string;
		/** Text shown for an option, when it differs from the stored value. */
		describe?: (value: string) => string;
		/** Tooltip for an option, saying where or how it applies. */
		hints?: Record<string, string>;
	}

	/** Every option as a one-click chip; typed values are added with Enter. */
	let { value, options, onchange, label, describe = (v) => v, hints = {} }: Props = $props();

	const list = $derived(value ?? []);
	const all = $derived([...options, ...list.filter((v) => !options.includes(v))]);
	const toggle = (o: string) => {
		const next = list.includes(o) ? list.filter((v) => v !== o) : [...list, o];
		onchange(next.length ? next : undefined);
	};
</script>

<div class="field">
	{#if label}<span>{label}</span>{/if}
	<div class="flex flex-wrap items-center gap-1" role="group" aria-label={label}>
		{#each all as o (o)}
			{@const on = list.includes(o)}
			<button
				type="button"
				class="px-1.5 py-0.5 text-xs {on
					? 'bg-secondary-500 text-secondary-contrast-500'
					: 'bg-surface-800 text-surface-300 hover:text-surface-50'}"
				aria-pressed={on}
				title={hints[o]}
				onclick={() => toggle(o)}>{describe(o)}</button
			>
		{/each}
		<input
			class="input w-24 px-1.5 py-0.5 text-xs"
			placeholder="+ other"
			aria-label="Add another {label ?? 'value'}"
			onkeydown={(e) => {
				const v = e.currentTarget.value.trim();
				if (e.key !== 'Enter' || !v) return;
				e.preventDefault();
				if (!list.includes(v)) onchange([...list, v]);
				e.currentTarget.value = '';
			}}
		/>
	</div>
</div>
