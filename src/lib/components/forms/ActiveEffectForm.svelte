<script lang="ts">
	import { ATTACK_HINTS, DURATION_HINTS, FREQUENCY_HINTS } from './hints';
	import ChoiceInput from '../ChoiceInput.svelte';
	import RichText from '../RichText.svelte';
	import TierInput from '../TierInput.svelte';
	import EffectFields from './EffectFields.svelte';
	import Flags from './Flags.svelte';
	import { ATTACK_KINDS, DURATIONS, FREQUENCIES } from './options';

	type Rec = Record<string, unknown>;
	interface Props {
		value: Rec;
		update: (changes: Rec) => void;
	}

	/** One active effect (schemas/common/active_effect.schema.json). */
	let { value, update }: Props = $props();
	const NUMBERS = [
		['accuracy', 'Accuracy'],
		['attack_bonus', 'Attack bonus'],
		['tech_accuracy', 'Tech accuracy'],
		['tech_attack_bonus', 'Tech attack bonus']
	] as const;
</script>

<div class="flex flex-col gap-2">
	<div class="grid grid-cols-2 gap-2 md:grid-cols-[2fr_1fr_1fr_1fr]">
		<label class="field">
			<span>Name</span>
			<input
				class="input"
				value={String(value.name ?? '')}
				oninput={(e) => update({ name: e.currentTarget.value || undefined })}
			/>
		</label>
		<ChoiceInput
			label="Frequency"
			placeholder="unlimited"
			value={String(value.frequency ?? '')}
			options={FREQUENCIES}
			hints={FREQUENCY_HINTS}
			onchange={(v) => update({ frequency: v || undefined })}
		/>
		<ChoiceInput
			label="Lasts until"
			value={String(value.duration ?? '')}
			options={DURATIONS}
			hints={DURATION_HINTS}
			onchange={(v) => update({ duration: v || undefined })}
		/>
		<ChoiceInput
			label="Applies to attack"
			placeholder="any"
			value={String(value.attack ?? '')}
			options={ATTACK_KINDS}
			hints={ATTACK_HINTS}
			onchange={(v) => update({ attack: v || undefined })}
		/>
	</div>
	<label class="field">
		<span>Condition</span>
		<input
			class="input"
			placeholder="When the effect applies, e.g. while Exposed"
			value={String(value.condition ?? '')}
			oninput={(e) => update({ condition: e.currentTarget.value || undefined })}
		/>
	</label>
	<RichText label="Detail" lines={2} value={value.detail} onchange={(v) => update({ detail: v })} />
	<div class="grid grid-cols-2 gap-2 md:grid-cols-4">
		{#each NUMBERS as [k, label] (k)}
			<TierInput {label} tierable={false} value={value[k]} onchange={(v) => update({ [k]: v })} />
		{/each}
	</div>
	<EffectFields {value} {update} />
	<Flags {value} {update} keys={['pilot', 'mech']} />
</div>
