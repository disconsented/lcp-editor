<script lang="ts">
	import { ACTIVATION_HINTS, FREQUENCY_HINTS } from './hints';
	import ChoiceInput from '../ChoiceInput.svelte';
	import RichText from '../RichText.svelte';
	import TierInput from '../TierInput.svelte';
	import EffectFields from './EffectFields.svelte';
	import Flags from './Flags.svelte';
	import { ACTIVATIONS, asList, FREQUENCIES, orNone, NEW_ITEM } from './options';
	import RowList from './RowList.svelte';

	type Rec = Record<string, unknown>;
	interface Props {
		value: unknown;
		onchange: (value: Rec[] | undefined) => void;
	}

	/** Actions (schemas/common/actions.schema.json): what the feature lets its user do. */
	let { value, onchange }: Props = $props();
</script>

<RowList
	cards
	items={asList(value)}
	onchange={(l) => onchange(orNone(l))}
	create={NEW_ITEM.actions}
	addLabel="Action"
	title={(a) => `${a.name || 'Unnamed'} · ${a.activation ?? ''}`}
>
	{#snippet row(a, put)}
		{@const update = (c: Rec) => put({ ...a, ...c })}
		<div class="flex flex-col gap-2">
			<div class="grid grid-cols-2 gap-2 md:grid-cols-[2fr_1fr_1fr_5rem]">
				<label class="field">
					<span>Name</span>
					<input
						class="input"
						value={String(a.name ?? '')}
						oninput={(e) => update({ name: e.currentTarget.value })}
					/>
				</label>
				<ChoiceInput
					label="Activation"
					value={String(a.activation ?? '')}
					options={ACTIVATIONS}
					hints={ACTIVATION_HINTS}
					onchange={(v) => update({ activation: v })}
				/>
				<ChoiceInput
					label="Frequency"
					placeholder="unlimited"
					value={String(a.frequency ?? '')}
					options={FREQUENCIES}
					hints={FREQUENCY_HINTS}
					onchange={(v) => update({ frequency: v || undefined })}
				/>
				<TierInput
					label="Cost"
					tierable={false}
					value={a.cost}
					placeholder="1"
					onchange={(v) => update({ cost: v })}
				/>
			</div>
			{#if a.activation === 'Reaction' || a.trigger}
				<RichText
					label="Trigger"
					lines={1}
					value={a.trigger}
					onchange={(v) => update({ trigger: v || undefined })}
				/>
			{/if}
			<RichText label="Detail" lines={2} value={a.detail} onchange={(v) => update({ detail: v })} />
			<EffectFields value={a} {update} />
			<Flags value={a} {update} keys={['pilot', 'mech', 'hide_active']} />
		</div>
	{/snippet}
</RowList>
