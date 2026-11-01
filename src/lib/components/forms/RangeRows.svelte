<script lang="ts">
	import { RANGE_HINTS } from './hints';
	import ChoiceInput from '../ChoiceInput.svelte';
	import TierInput from '../TierInput.svelte';
	import { asList, orNone, RANGE_TYPES, NEW_ITEM } from './options';
	import RowList from './RowList.svelte';

	type Rec = Record<string, unknown>;
	interface Props {
		value: unknown;
		onchange: (value: Rec[] | undefined) => void;
	}

	let { value, onchange }: Props = $props();
</script>

<RowList
	items={asList(value)}
	onchange={(list) => onchange(orNone(list))}
	create={NEW_ITEM.range}
	addLabel="Range"
>
	{#snippet row(r, set)}
		<div class="flex items-start gap-1">
			<ChoiceInput
				class="w-32 shrink-0"
				placeholder="Range type"
				value={String(r.type ?? '')}
				options={RANGE_TYPES}
				hints={RANGE_HINTS}
				onchange={(v) => set({ ...r, type: v })}
			/>
			<TierInput
				class="flex-1"
				value={r.val}
				placeholder="Range, e.g. 10"
				onchange={(v) => set({ ...r, val: v ?? 0 })}
			/>
		</div>
	{/snippet}
</RowList>
