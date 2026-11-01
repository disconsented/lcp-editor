<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';

	interface Props {
		items: T[];
		onchange: (items: T[]) => void;
		/** Makes the item that "+ add" appends. */
		create: () => T;
		addLabel: string;
		row: Snippet<[item: T, set: (item: T) => void, index: number]>;
		/** Stack rows as cards with a header, for items with many fields. */
		cards?: boolean;
		title?: (item: T, index: number) => string;
	}

	let { items, onchange, create, addLabel, row, cards = false, title }: Props = $props();

	const set = (i: number) => (item: T) => onchange(items.map((x, j) => (j === i ? item : x)));
	const remove = (i: number) => onchange(items.filter((_, j) => j !== i));
	function move(i: number, by: number) {
		const list = [...items];
		[list[i], list[i + by]] = [list[i + by], list[i]];
		onchange(list);
	}
</script>

<div class="flex flex-col gap-1.5">
	{#each items as item, i (i)}
		{#if cards}
			<div class="clipped-small border-l-2 border-surface-500 bg-surface-800/60">
				<div class="flex items-center gap-1 px-2 py-0.5">
					<span class="min-w-0 flex-1 truncate text-xs font-semibold text-surface-200"
						>{title?.(item, i) ?? `#${i + 1}`}</span
					>
					<button
						type="button"
						class="btn-icon btn-icon-sm hover:preset-tonal"
						title="Move up"
						disabled={i === 0}
						onclick={() => move(i, -1)}>↑</button
					>
					<button
						type="button"
						class="btn-icon btn-icon-sm hover:preset-tonal"
						title="Move down"
						disabled={i === items.length - 1}
						onclick={() => move(i, 1)}>↓</button
					>
					<button
						type="button"
						class="btn-icon btn-icon-sm hover:preset-filled-error-500"
						aria-label="Remove {title?.(item, i) ?? 'item'}"
						onclick={() => remove(i)}>✕</button
					>
				</div>
				<div class="px-2 pb-2">{@render row(item, set(i), i)}</div>
			</div>
		{:else}
			<div class="flex items-start gap-1">
				<div class="min-w-0 flex-1">{@render row(item, set(i), i)}</div>
				<button
					type="button"
					class="mt-0.5 btn-icon btn-icon-sm hover:preset-filled-error-500"
					aria-label="Remove"
					onclick={() => remove(i)}>✕</button
				>
			</div>
		{/if}
	{/each}
	<button
		type="button"
		class="btn self-start preset-tonal text-xs btn-sm"
		onclick={() => onchange([...items, create()])}>+ {addLabel}</button
	>
</div>
