<script lang="ts">
	import { Switch } from '@skeletonlabs/skeleton-svelte';
	import { featureColor } from '../client/colors';
	import { usePack, useSelection } from '../client/context';
	import { newFeature, setName, setRecord } from '../model/ops';
	import {
		npcFeatureTypes,
		type NpcFeature,
		type NpcFeatureType,
		type TagRef
	} from '../model/types';
	import ChoiceInput from './ChoiceInput.svelte';
	import IdField from './IdField.svelte';
	import JsonField from './JsonField.svelte';
	import RichText from './RichText.svelte';
	import TagPicker from './TagPicker.svelte';
	import TierInput from './TierInput.svelte';

	interface Props {
		file: string;
		index: number;
	}

	let { file, index }: Props = $props();
	const pack = usePack();
	const sel = useSelection();

	const f = $derived((pack.files[file] as NpcFeature[])[index]);
	const key = (k: string) => `${file}:${index}:${k}`;

	const DAMAGE_TYPES = ['Kinetic', 'Energy', 'Explosive', 'Heat', 'Burn', 'Variable'];
	const RANGE_TYPES = ['Range', 'Threat', 'Thrown', 'Line', 'Cone', 'Blast', 'Burst'];
	const SIZES = ['Auxiliary', 'Main', 'Heavy', 'Superheavy'];
	const WEAPON_KINDS = ['Rifle', 'Cannon', 'Launcher', 'CQB', 'Nexus', 'Melee'];
	const ADVANCED = ['actions', 'bonuses', 'active_effects', 'deployables', 'synergies'];

	/** Fields that only make sense for one feature type. */
	const TYPE_FIELDS: Record<NpcFeatureType, string[]> = {
		trait: [],
		system: [],
		reaction: ['trigger'],
		tech: ['tech_type', 'accuracy', 'attack_bonus'],
		weapon: [
			'weapon_type',
			'damage',
			'range',
			'attacks',
			'accuracy',
			'attack_bonus',
			'on_hit',
			'on_crit',
			'on_attack',
			'on_miss'
		]
	};

	function update(changes: Record<string, unknown>, k?: string) {
		const next: Record<string, unknown> = { ...f, ...changes };
		for (const [name, value] of Object.entries(changes)) if (value === undefined) delete next[name];
		pack.apply(setRecord(pack.files, file, index, next), k);
	}

	function rename(name: string) {
		const op = setName(pack.files, file, index, name);
		pack.apply(op, key('name'));
		sel.follow(op.at);
	}

	/** Keeps shared fields, drops the old type's own fields, adds the new type's defaults. */
	function changeType(type: NpcFeatureType) {
		if (type === f.type) return;
		const fresh = newFeature(type, f.id, f.name, !!f.base) as Record<string, unknown>;
		const next: Record<string, unknown> = {};
		for (const [k, v] of Object.entries(f)) {
			if (TYPE_FIELDS[f.type]?.includes(k) && !TYPE_FIELDS[type].includes(k)) continue;
			next[k] = v;
		}
		for (const [k, v] of Object.entries(fresh)) if (!(k in next)) next[k] = v;
		next.type = type;
		pack.apply(setRecord(pack.files, file, index, next));
	}

	/** `weapon_type` is "<size> <weapon>"; either part may be custom text. */
	const weaponParts = $derived.by(() => {
		const text = typeof f.weapon_type === 'string' ? f.weapon_type.trim() : '';
		const size = SIZES.find((s) => text === s || text.startsWith(s + ' '));
		if (size) return { size, kind: text.slice(size.length).trim() };
		const space = text.indexOf(' ');
		return space === -1
			? { size: '', kind: text }
			: { size: text.slice(0, space), kind: text.slice(space + 1) };
	});
	const setWeaponType = (size: string, kind: string) =>
		update(
			{ weapon_type: [size.trim(), kind.trim()].filter(Boolean).join(' ') },
			key('weapon_type')
		);

	type Row = Record<string, unknown>;
	const rows = (k: string) => (Array.isArray(f[k]) ? (f[k] as Row[]) : []);
	const setRow = (k: string, i: number, row: Row) =>
		update({ [k]: rows(k).map((r, j) => (j === i ? row : r)) }, key(`${k}${i}`));

	let nameInput: HTMLInputElement | undefined = $state();
	$effect(() => {
		if (sel.focusTick && sel.view.file === file && sel.view.index === index) {
			nameInput?.focus();
			nameInput?.select();
		}
	});
</script>

{#if f}
	<div class="flex flex-col gap-2">
		<div class="flex flex-wrap items-end gap-2">
			<label class="field min-w-56 flex-1">
				<span>Name</span>
				<input
					class="input"
					value={f.name}
					oninput={(e) => rename(e.currentTarget.value)}
					bind:this={nameInput}
				/>
			</label>
			<div class="field">
				<span>Type</span>
				<div class="flex" role="radiogroup" aria-label="Feature type">
					{#each npcFeatureTypes as t (t)}
						{@const on = f.type === t}
						<button
							type="button"
							role="radio"
							aria-checked={on}
							class="px-2.5 py-1.5 text-[0.65rem] font-bold tracking-wider uppercase {on
								? 'text-white'
								: 'bg-surface-800 text-surface-300 hover:text-surface-50'}"
							style:background-color={on ? featureColor({ ...f, type: t }) : undefined}
							onclick={() => changeType(t)}>{t}</button
						>
					{/each}
				</div>
			</div>
			<Switch checked={!!f.base} onCheckedChange={(d) => update({ base: d.checked })}>
				<Switch.Control><Switch.Thumb /></Switch.Control>
				<Switch.Label class="text-xs">{f.base ? 'Base' : 'Optional'}</Switch.Label>
				<Switch.HiddenInput />
			</Switch>
		</div>
		<IdField {file} {index} />

		{#if f.type === 'reaction'}
			<RichText
				label="Trigger"
				lines={1}
				value={f.trigger}
				onchange={(v) => update({ trigger: v }, key('trigger'))}
			/>
		{/if}

		{#if f.type === 'tech'}
			<div class="grid grid-cols-3 gap-2">
				<ChoiceInput
					label="Tech type"
					value={String(f.tech_type ?? 'Quick')}
					options={['Quick', 'Full']}
					onchange={(v) => update({ tech_type: v }, key('tech_type'))}
				/>
				<TierInput
					label="Attack bonus"
					value={f.attack_bonus}
					onchange={(v) => update({ attack_bonus: v }, key('attack_bonus'))}
				/>
				<TierInput
					label="Accuracy"
					value={f.accuracy}
					onchange={(v) => update({ accuracy: v }, key('accuracy'))}
				/>
			</div>
		{/if}

		{#if f.type === 'weapon'}
			<div class="grid grid-cols-2 gap-2 md:grid-cols-5">
				<ChoiceInput
					label="Size"
					value={weaponParts.size}
					options={SIZES}
					onchange={(v) => setWeaponType(v, weaponParts.kind)}
				/>
				<ChoiceInput
					label="Weapon"
					value={weaponParts.kind}
					options={WEAPON_KINDS}
					onchange={(v) => setWeaponType(weaponParts.size, v)}
				/>
				<TierInput
					label="Attacks"
					value={f.attacks}
					placeholder="1"
					onchange={(v) => update({ attacks: v }, key('attacks'))}
				/>
				<TierInput
					label="Attack bonus"
					value={f.attack_bonus}
					onchange={(v) => update({ attack_bonus: v }, key('attack_bonus'))}
				/>
				<TierInput
					label="Accuracy"
					value={f.accuracy}
					onchange={(v) => update({ accuracy: v }, key('accuracy'))}
				/>
			</div>

			<div class="grid gap-2 md:grid-cols-2">
				<div class="field">
					<span>Damage</span>
					{#each rows('damage') as d, i (i)}
						<div class="flex items-start gap-1">
							<ChoiceInput
								class="w-36 shrink-0"
								placeholder="Damage type"
								value={String(d.type ?? 'Kinetic')}
								options={DAMAGE_TYPES}
								onchange={(v) => setRow('damage', i, { ...d, type: v })}
							/>
							<TierInput
								class="flex-1"
								value={d.val}
								placeholder="Damage, e.g. 4 or 1d6+2"
								onchange={(v) => setRow('damage', i, { ...d, val: v ?? 0 })}
							/>
							<button
								type="button"
								class="btn-icon preset-tonal btn-icon-sm"
								aria-label="Remove damage"
								onclick={() => update({ damage: rows('damage').filter((_, j) => j !== i) })}
								>✕</button
							>
						</div>
					{/each}
					<button
						type="button"
						class="btn self-start preset-tonal btn-sm"
						onclick={() =>
							update({ damage: [...rows('damage'), { type: 'Kinetic', val: [0, 0, 0] }] })}
						>+ Damage</button
					>
				</div>
				<div class="field">
					<span>Range</span>
					{#each rows('range') as r, i (i)}
						<div class="flex items-start gap-1">
							<ChoiceInput
								class="w-36 shrink-0"
								placeholder="Range type"
								value={String(r.type ?? 'Range')}
								options={RANGE_TYPES}
								onchange={(v) => setRow('range', i, { ...r, type: v })}
							/>
							<TierInput
								class="flex-1"
								value={r.val}
								placeholder="Range, e.g. 10"
								onchange={(v) => setRow('range', i, { ...r, val: v ?? 0 })}
							/>
							<button
								type="button"
								class="btn-icon preset-tonal btn-icon-sm"
								aria-label="Remove range"
								onclick={() => update({ range: rows('range').filter((_, j) => j !== i) })}>✕</button
							>
						</div>
					{/each}
					<button
						type="button"
						class="btn self-start preset-tonal btn-sm"
						onclick={() => update({ range: [...rows('range'), { type: 'Range', val: 10 }] })}
						>+ Range</button
					>
				</div>
			</div>
		{/if}

		<RichText
			label="Effect"
			value={f.effect}
			onchange={(v) => update({ effect: v }, key('effect'))}
		/>

		{#if f.type === 'weapon'}
			<div class="grid gap-2 md:grid-cols-2">
				{#each ['on_hit', 'on_crit', 'on_attack', 'on_miss'] as k (k)}
					{#if typeof f[k] === 'object' && f[k] !== null}
						<JsonField
							label={k.replace('_', ' ')}
							value={f[k]}
							rows={3}
							onchange={(v) => update({ [k]: v }, key(k))}
						/>
					{:else if k === 'on_hit' || k === 'on_crit' || f[k]}
						<RichText
							label={k.replace('_', ' ')}
							lines={1}
							value={f[k]}
							onchange={(v) => update({ [k]: v || undefined }, key(k))}
						/>
					{/if}
				{/each}
			</div>
		{/if}

		<div class="field">
			<span>Tags</span>
			<TagPicker value={f.tags} onchange={(tags: TagRef[]) => update({ tags })} />
		</div>

		<details class="card preset-outlined-surface-500 p-2">
			<summary class="cursor-pointer text-sm opacity-80">
				Advanced: {ADVANCED.filter((k) => f[k] !== undefined).join(', ') ||
					'actions, bonuses, effects'}
			</summary>
			<div class="mt-2 grid gap-2 md:grid-cols-2">
				{#each ADVANCED as k (k)}
					<JsonField label={k} value={f[k]} onchange={(v) => update({ [k]: v }, key(k))} />
				{/each}
			</div>
			<div class="mt-2 flex flex-wrap gap-4 text-sm">
				{#each ['hide_active', 'deprecated', 'build_feature'] as k (k)}
					<label class="flex items-center gap-2">
						<input
							type="checkbox"
							class="checkbox"
							checked={!!f[k]}
							onchange={(e) => update({ [k]: e.currentTarget.checked || undefined })}
						/>
						{k}
					</label>
				{/each}
			</div>
		</details>
	</div>
{/if}
