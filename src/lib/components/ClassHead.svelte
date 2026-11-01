<script lang="ts">
	import { usePack, useSelection } from '../client/context';
	import { setName, setRecord } from '../model/ops';
	import IdField from './IdField.svelte';
	import TierInput from './TierInput.svelte';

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

	/** Size is a list of allowed sizes per tier: `1/1/2`, or `1|2/2/3` for a choice. */
	const sizeText = $derived.by(() => {
		const s = stats.size;
		if (Array.isArray(s))
			return s.map((t) => (Array.isArray(t) ? t.join('|') : String(t))).join('/');
		return s === undefined ? '' : String(s);
	});
	function setSize(text: string) {
		const tiers = text.split('/').map((t) =>
			t
				.split('|')
				.map((v) => Number(v.trim()))
				.filter((n) => [0.5, 1, 2, 3].includes(n))
		);
		if (tiers.every((t) => t.length === 0)) return setStat('size', undefined);
		while (tiers.length < 3) tiers.push(tiers[tiers.length - 1]);
		setStat('size', tiers.slice(0, 3));
	}
</script>

<div class="flex flex-col gap-3">
	<div class="grid gap-3 md:grid-cols-[1fr_12rem]">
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
		<label class="field">
			<span>Role</span>
			<select
				class="select capitalize"
				value={String(c.role ?? '')}
				onchange={(e) => update({ role: e.currentTarget.value })}
			>
				{#each ROLES as r (r)}<option value={r}>{r}</option>{/each}
			</select>
		</label>
	</div>
	<IdField {file} {index} />
	<div class="grid gap-3 md:grid-cols-2">
		{#each ['flavor', 'tactics'] as k (k)}
			<label class="field">
				<span>{k}</span>
				<textarea
					class="textarea"
					rows="3"
					value={String(info[k] ?? '')}
					oninput={(e) => update({ info: { ...info, [k]: e.currentTarget.value } }, key(k))}
				></textarea>
			</label>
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
		<span>Stats (tier 1/2/3, or one value for all tiers)</span>
		<div class="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
			{#each STATS as [k, label] (k)}
				<TierInput {label} value={stats[k]} tiered onchange={(v) => setStat(k, v)} />
			{/each}
			<label class="field">
				<span>Size</span>
				<input
					class="input font-mono"
					placeholder="1/1/2"
					value={sizeText}
					onchange={(e) => setSize(e.currentTarget.value)}
				/>
			</label>
		</div>
	</div>
</div>
