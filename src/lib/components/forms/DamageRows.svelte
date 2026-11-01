<script lang="ts">
	import { DAMAGE_HINTS } from './hints';
	import ChoiceInput from '../ChoiceInput.svelte';
	import TierInput from '../TierInput.svelte';
	import { asList, DAMAGE_TYPES, orNone, NEW_ITEM } from './options';
	import RowList from './RowList.svelte';

	type Rec = Record<string, unknown>;
	interface Props {
		value: unknown;
		onchange: (value: Rec[] | undefined) => void;
		addLabel?: string;
	}

	let { value, onchange, addLabel = 'Damage' }: Props = $props();
</script>

<RowList
	items={asList(value)}
	onchange={(list) => onchange(orNone(list))}
	create={NEW_ITEM.damage}
	{addLabel}
>
	{#snippet row(d, set)}
		<div class="flex items-start gap-1">
			<ChoiceInput
				class="w-32 shrink-0"
				placeholder="Damage type"
				value={String(d.type ?? '')}
				options={DAMAGE_TYPES}
				hints={DAMAGE_HINTS}
				onchange={(v) => set({ ...d, type: v || undefined })}
			/>
			<TierInput
				class="flex-1"
				value={d.val}
				placeholder="Damage, e.g. 4 or 1d6+2"
				onchange={(v) => set({ ...d, val: v ?? 0 })}
			/>
			<button
				type="button"
				class="mt-1 px-1.5 py-0.5 text-[0.65rem] font-bold {d.ap
					? 'bg-secondary-500 text-secondary-contrast-500'
					: 'bg-surface-800 text-surface-400'}"
				title="Armour piercing: ignores armour"
				aria-pressed={!!d.ap}
				onclick={() => set({ ...d, ap: d.ap ? undefined : true })}>AP</button
			>
		</div>
	{/snippet}
</RowList>
