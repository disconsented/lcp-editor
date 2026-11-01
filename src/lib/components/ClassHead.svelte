<script lang="ts">
	import { usePack, useSelection } from '../client/context';
	import { setName, setRecord } from '../model/ops';
	import ChoiceInput from './ChoiceInput.svelte';
	import IdField from './IdField.svelte';
	import RichText from './RichText.svelte';
	import TierInput from './TierInput.svelte';
	import { tierCells, type TierValue } from './tiers';

	interface Props {
		file: string;
		index: number;
	}

	let { file, index }: Props = $props();
	const pack = usePack();
	const sel = useSelection();
	type Rec = Record<string, unknown>;
	const c = $derived((pack.files[file] as Rec[])[index]);
	const info = $derived((c.info as Rec | undefined) ?? {});
	const stats = $derived((c.stats as Rec | undefined) ?? {});
	const key = (k: string) => `${file}:${index}:${k}`;

	const ROLES = ['artillery', 'controller', 'defender', 'striker', 'support', 'biological'];
	const STATS: [string, string][] = [
		['hp', 'HP'],
		['armor', 'Armor'],
		['evade', 'Evasion'],
		['edef', 'E-Defense'],
		['heatcap', 'Heat cap'],
		['speed', 'Speed'],
		['sensor', 'Sensors'],
		['save', 'Save'],
		['activations', 'Activations'],
		['hull', 'Hull'],
		['agility', 'Agility'],
		['systems', 'Systems'],
		['engineering', 'Engineering'],
		['structure', 'Structure'],
		['stress', 'Stress']
	];

	function update(changes: Rec, k?: string) {
		pack.apply(setRecord(pack.files, file, index, { ...c, ...changes }), k);
	}

	function setStat(stat: string, value: unknown) {
		const next = { ...stats };
		if (value === undefined) delete next[stat];
		else next[stat] = value;
		update({ stats: next }, key(`stats.${stat}`));
	}

	/** Size is a list of allowed sizes per tier: `[[1], [1, 2], [2]]`. */
	function sizeTiers(v: TierValue | undefined): TierValue | undefined {
		if (v === undefined) return undefined;
		return tierCells(v).map((c) =>
			(Array.isArray(c) ? c : c === undefined ? [] : [c]).filter((n) => typeof n === 'number')
		);
	}
</script>

<div class="flex flex-col gap-2">
	<div class="grid gap-2 md:grid-cols-[1fr_12rem]">
		<label class="field">
			<span>Class name</span>
			<input
				class="input text-lg font-semibold"
				value={String(c.name ?? '')}
				oninput={(e) => {
					const op = setName(pack.files, file, index, e.currentTarget.value);
					pack.apply(op, key('name'));
					sel.follow(op.at);
				}}
			/>
		</label>
		<ChoiceInput
			label="Role"
			value={String(c.role ?? '')}
			options={ROLES}
			onchange={(v) => update({ role: v }, key('role'))}
		/>
	</div>
	<IdField {file} {index} />
	<div class="grid gap-2 md:grid-cols-2">
		{#each ['flavor', 'tactics'] as k (k)}
			<RichText
				label={k}
				lines={2}
				value={info[k]}
				onchange={(v) => update({ info: { ...info, [k]: v } }, key(k))}
			/>
		{/each}
	</div>
	<label class="field">
		<span>Terse</span>
		<input
			class="input"
			value={String(info.terse ?? '')}
			oninput={(e) =>
				update({ info: { ...info, terse: e.currentTarget.value || undefined } }, key('terse'))}
		/>
	</label>
	<div class="field">
		<span>Stats</span>
		<div class="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
			{#each STATS as [k, label] (k)}
				<TierInput {label} value={stats[k]} onchange={(v) => setStat(k, v)} />
			{/each}
			<TierInput
				label="Size"
				value={stats.size}
				normalize={sizeTiers}
				onchange={(v) => setStat('size', v)}
			/>
		</div>
	</div>
</div>
