<script lang="ts">
	import { ACTIVATION_HINTS } from './hints';
	import type { TagRef } from '../../model/types';
	import ChoiceInput from '../ChoiceInput.svelte';
	import RichText from '../RichText.svelte';
	import TagPicker from '../TagPicker.svelte';
	import TierInput from '../TierInput.svelte';
	import ActionList from './ActionList.svelte';
	import BonusList from './BonusList.svelte';
	import { ACTIVATIONS, asList, DEPLOYABLE_TYPES, orNone, NEW_ITEM } from './options';
	import RowList from './RowList.svelte';

	type Rec = Record<string, unknown>;
	interface Props {
		value: unknown;
		onchange: (value: Rec[] | undefined) => void;
	}

	/** Deployables (IDeployableData): drones, mines and objects the feature places. */
	let { value, onchange }: Props = $props();

	const ACTIVATION_KEYS = [
		['activation', 'Deploy'],
		['deactivation', 'Deactivate'],
		['recall', 'Recall'],
		['redeploy', 'Redeploy']
	] as const;
	/** hp, evasion and edef may be per tier; the schema allows only one value for the rest. */
	const STATS = [
		['size', 'Size', false],
		['hp', 'HP', true],
		['armor', 'Armor', false],
		['evasion', 'Evasion', true],
		['edef', 'E-Defense', true],
		['heatcap', 'Heat cap', false],
		['repcap', 'Repair cap', false],
		['speed', 'Speed', false],
		['sensor_range', 'Sensors', false],
		['tech_attack', 'Tech attack', false],
		['save', 'Save', false],
		['instances', 'Instances', false],
		['cost', 'Cost', false]
	] as const;
</script>

<RowList
	cards
	items={asList(value)}
	onchange={(l) => onchange(orNone(l))}
	create={NEW_ITEM.deployables}
	addLabel="Deployable"
	title={(d) => `${d.name || 'Unnamed'} · ${d.type ?? ''}`}
>
	{#snippet row(d, put)}
		{@const update = (c: Rec) => put({ ...d, ...c })}
		<div class="flex flex-col gap-2">
			<div class="grid grid-cols-2 gap-2 md:grid-cols-[2fr_1fr]">
				<label class="field">
					<span>Name</span>
					<input
						class="input"
						value={String(d.name ?? '')}
						oninput={(e) => update({ name: e.currentTarget.value })}
					/>
				</label>
				<ChoiceInput
					label="Type"
					value={String(d.type ?? '')}
					options={DEPLOYABLE_TYPES}
					onchange={(v) => update({ type: v })}
				/>
			</div>
			<RichText label="Detail" lines={2} value={d.detail} onchange={(v) => update({ detail: v })} />
			<div class="grid grid-cols-2 gap-2 md:grid-cols-4">
				{#each ACTIVATION_KEYS as [k, label] (k)}
					<ChoiceInput
						{label}
						value={String(d[k] ?? '')}
						options={ACTIVATIONS}
						hints={ACTIVATION_HINTS}
						onchange={(v) => update({ [k]: v || undefined })}
					/>
				{/each}
			</div>
			<div class="grid grid-cols-3 gap-2 md:grid-cols-5 lg:grid-cols-7">
				{#each STATS as [k, label, tierable] (k)}
					<TierInput {label} {tierable} value={d[k]} onchange={(v) => update({ [k]: v })} />
				{/each}
			</div>
			<div class="field">
				<span>Tags</span>
				<TagPicker
					value={d.tags as TagRef[] | undefined}
					onchange={(tags) => update({ tags: orNone(tags) })}
				/>
			</div>
			<div class="field">
				<span>Actions</span>
				<ActionList value={d.actions} onchange={(v) => update({ actions: v })} />
			</div>
			<div class="field">
				<span>Bonuses</span>
				<BonusList value={d.bonuses} onchange={(v) => update({ bonuses: v })} />
			</div>
		</div>
	{/snippet}
</RowList>
