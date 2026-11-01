<script lang="ts">
	import { SegmentedControl, Switch } from '@skeletonlabs/skeleton-svelte';
	import { usePack, useSelection } from '../client/context';
	import { newFeature, setName, setRecord } from '../model/ops';
	import {
		npcFeatureTypes,
		type NpcFeature,
		type NpcFeatureType,
		type TagRef
	} from '../model/types';
	import IdField from './IdField.svelte';
	import JsonField from './JsonField.svelte';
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
	const RANGE_TYPES = ['Range', 'Threat', 'Line', 'Cone', 'Blast', 'Burst'];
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

	const weaponParts = $derived.by(() => {
		const text = typeof f.weapon_type === 'string' ? f.weapon_type : '';
		const size = SIZES.find((s) => text.startsWith(s + ' '));
		const kind = size ? text.slice(size.length + 1) : '';
		return { size, kind, custom: !size || !WEAPON_KINDS.includes(kind) ? text : '' };
	});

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
	<div class="flex flex-col gap-3">
		<div class="flex flex-wrap items-end gap-3">
			<label class="field min-w-56 flex-1">
				<span>Name</span>
				<input
					class="input"
					value={f.name}
					oninput={(e) => rename(e.currentTarget.value)}
					bind:this={nameInput}
				/>
			</label>
			<SegmentedControl
				value={f.type}
				onValueChange={(d) => d.value && changeType(d.value as NpcFeatureType)}
			>
				<SegmentedControl.Control>
					<SegmentedControl.Indicator />
					{#each npcFeatureTypes as t (t)}
						<SegmentedControl.Item value={t}>
							<SegmentedControl.ItemText class="capitalize">{t}</SegmentedControl.ItemText>
							<SegmentedControl.ItemHiddenInput />
						</SegmentedControl.Item>
					{/each}
				</SegmentedControl.Control>
			</SegmentedControl>
			<Switch checked={!!f.base} onCheckedChange={(d) => update({ base: d.checked })}>
				<Switch.Control><Switch.Thumb /></Switch.Control>
				<Switch.Label>{f.base ? 'Base' : 'Optional'}</Switch.Label>
				<Switch.HiddenInput />
			</Switch>
		</div>
		<IdField {file} {index} />

		{#if f.type === 'reaction'}
			<label class="field">
				<span>Trigger</span>
				<input
					class="input"
					value={f.trigger ?? ''}
					oninput={(e) => update({ trigger: e.currentTarget.value }, key('trigger'))}
				/>
			</label>
		{/if}

		{#if f.type === 'tech'}
			<div class="grid grid-cols-3 gap-3">
				<label class="field">
					<span>Tech type</span>
					<select
						class="select"
						value={f.tech_type ?? 'Quick'}
						onchange={(e) => update({ tech_type: e.currentTarget.value })}
					>
						<option>Quick</option>
						<option>Full</option>
					</select>
				</label>
				<TierInput
					label="Attack bonus"
					value={f.attack_bonus}
					tiered
					onchange={(v) => update({ attack_bonus: v }, key('attack_bonus'))}
				/>
				<TierInput
					label="Accuracy"
					value={f.accuracy}
					tiered
					onchange={(v) => update({ accuracy: v }, key('accuracy'))}
				/>
			</div>
		{/if}

		{#if f.type === 'weapon'}
			<div class="grid grid-cols-2 gap-3 md:grid-cols-5">
				<label class="field">
					<span>Size</span>
					<select
						class="select"
						value={weaponParts.size ?? ''}
						onchange={(e) =>
							update({
								weapon_type: `${e.currentTarget.value} ${weaponParts.kind || 'Rifle'}`
							})}
					>
						{#each SIZES as s (s)}<option>{s}</option>{/each}
					</select>
				</label>
				<label class="field">
					<span>Weapon</span>
					<select
						class="select"
						value={weaponParts.kind}
						onchange={(e) =>
							update({
								weapon_type: `${weaponParts.size ?? 'Main'} ${e.currentTarget.value}`
							})}
					>
						{#each WEAPON_KINDS as k (k)}<option>{k}</option>{/each}
					</select>
				</label>
				<TierInput
					label="Attacks"
					value={f.attacks}
					placeholder="1"
					onchange={(v) => update({ attacks: v }, key('attacks'))}
				/>
				<TierInput
					label="Attack bonus"
					value={f.attack_bonus}
					tiered
					onchange={(v) => update({ attack_bonus: v }, key('attack_bonus'))}
				/>
				<TierInput
					label="Accuracy"
					value={f.accuracy}
					tiered
					onchange={(v) => update({ accuracy: v }, key('accuracy'))}
				/>
			</div>
			{#if weaponParts.custom}
				<p class="text-xs text-warning-500">
					Weapon type "{weaponParts.custom}" is not a size + weapon pair. Pick both above to replace
					it.
				</p>
			{/if}

			<div class="grid gap-3 md:grid-cols-2">
				<div class="field">
					<span>Damage</span>
					{#each rows('damage') as d, i (i)}
						<div class="flex gap-1">
							<select
								class="select w-32"
								aria-label="Damage type"
								value={d.type ?? 'Kinetic'}
								onchange={(e) => setRow('damage', i, { ...d, type: e.currentTarget.value })}
							>
								{#each DAMAGE_TYPES as t (t)}<option>{t}</option>{/each}
							</select>
							<TierInput
								value={d.val}
								placeholder="2/3/4 or 1d6"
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
						<div class="flex gap-1">
							<select
								class="select w-32"
								aria-label="Range type"
								value={r.type ?? 'Range'}
								onchange={(e) => setRow('range', i, { ...r, type: e.currentTarget.value })}
							>
								{#each RANGE_TYPES as t (t)}<option>{t}</option>{/each}
							</select>
							<TierInput
								value={r.val}
								placeholder="10"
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

		<label class="field">
			<span>Effect</span>
			<textarea
				class="textarea"
				rows="3"
				value={f.effect ?? ''}
				oninput={(e) => update({ effect: e.currentTarget.value }, key('effect'))}></textarea>
		</label>

		{#if f.type === 'weapon'}
			<div class="grid gap-3 md:grid-cols-2">
				{#each ['on_hit', 'on_crit', 'on_attack', 'on_miss'] as k (k)}
					{#if typeof f[k] === 'object' && f[k] !== null}
						<JsonField
							label={k.replace('_', ' ')}
							value={f[k]}
							rows={3}
							onchange={(v) => update({ [k]: v }, key(k))}
						/>
					{:else if k === 'on_hit' || k === 'on_crit' || f[k]}
						<label class="field">
							<span>{k.replace('_', ' ')}</span>
							<input
								class="input"
								value={(f[k] as string) ?? ''}
								oninput={(e) => update({ [k]: e.currentTarget.value || undefined }, key(k))}
							/>
						</label>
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
			<div class="mt-2 grid gap-3 md:grid-cols-2">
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
