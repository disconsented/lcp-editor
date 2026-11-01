<script lang="ts">
	import { usePack } from '../client/context';
	import { tagGroups, tagLabel, takesValue } from '../client/refs';
	import type { RefEntry } from '../core/core';
	import type { TagRef } from '../model/types';
	import RefGrid from './RefGrid.svelte';

	interface Props {
		value: TagRef[] | undefined;
		onchange: (tags: TagRef[]) => void;
	}

	let { value, onchange }: Props = $props();
	const pack = usePack();

	const tags = $derived(value ?? []);
	const groups = $derived(tagGroups(pack.files, pack.external));
	const known = $derived(new Map(groups.flatMap((g) => g.entries).map((e) => [e.id, e])));
	const selected = $derived(new Set(tags.map((t) => t.id)));
	let open = $state(false);

	function toggle(e: RefEntry) {
		if (selected.has(e.id)) onchange(tags.filter((t) => t.id !== e.id));
		else onchange([...tags, takesValue(e) ? { id: e.id, val: 1 } : { id: e.id }]);
	}

	/** Numbers stay numbers. Anything else, such as `{1/2/3}`, is kept as text. */
	function setVal(i: number, text: string) {
		const n = Number(text);
		const val = text === '' ? undefined : Number.isFinite(n) ? n : text;
		onchange(tags.map((t, j) => (j === i ? { ...t, val } : t)));
	}
</script>

<div class="flex flex-col gap-2">
	<div class="flex flex-wrap items-center gap-1">
		{#each tags as tag, i (tag.id + i)}
			{@const def = known.get(tag.id)}
			<span
				class="chip {def ? 'preset-filled-secondary-500' : 'preset-filled-warning-500'} gap-1"
				title={def ? def.description : 'Unknown tag'}
			>
				{tagLabel(def, tag.id, tag.val)}
				{#if takesValue(def) || tag.val !== undefined}
					<input
						class="input h-6 w-16 px-1 font-mono text-xs"
						aria-label="{tag.id} value"
						value={tag.val ?? ''}
						oninput={(e) => setVal(i, e.currentTarget.value)}
					/>
				{/if}
				<button
					type="button"
					class="opacity-70 hover:opacity-100"
					aria-label="Remove {tag.id}"
					onclick={() => onchange(tags.filter((_, j) => j !== i))}>✕</button
				>
			</span>
		{/each}
		<button type="button" class="btn preset-tonal btn-sm" onclick={() => (open = !open)}>
			{open ? 'Done' : '+ Tags'}
		</button>
	</div>
	{#if open}
		<div class="card preset-outlined-surface-500 p-3">
			<RefGrid {groups} {selected} ontoggle={toggle} label={(e) => tagLabel(e, e.id)} />
		</div>
	{/if}
</div>
