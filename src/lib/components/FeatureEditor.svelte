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
	import ActionList from './forms/ActionList.svelte';
	import ActiveEffectForm from './forms/ActiveEffectForm.svelte';
	import ActiveEffectList from './forms/ActiveEffectList.svelte';
	import BonusList from './forms/BonusList.svelte';
	import DamageRows from './forms/DamageRows.svelte';
	import DeployableList from './forms/DeployableList.svelte';
	import Flags from './forms/Flags.svelte';
	import { FEATURE_TYPE_HINTS } from './forms/hints';
	import { NEW_ITEM, WEAPON_SIZES, WEAPON_TYPES } from './forms/options';
	import RangeRows from './forms/RangeRows.svelte';
	import SynergyList from './forms/SynergyList.svelte';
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

	const SIZES = WEAPON_SIZES;
	const WEAPON_KINDS = WEAPON_TYPES;
	const ON_KEYS = [
		['on_hit', 'On hit'],
		['on_crit', 'On crit'],
		['on_attack', 'On attack'],
		['on_miss', 'On miss']
	] as const;
	const SUBFORMS = [
		['actions', 'Actions'],
		['bonuses', 'Bonuses'],
		['active_effects', 'Active effects'],
		['deployables', 'Deployables'],
		['synergies', 'Synergies']
	] as const;
	type Sub = (typeof SUBFORMS)[number][0];

	let openedOn = $state<string[]>([]);
	/** on_* fields set to plain text in this session. Other empty fields show the effect form. */
	let plainOn = $state<string[]>([]);
	const onShown = (k: string) =>
		k === 'on_hit' || k === 'on_crit' || !!f[k] || openedOn.includes(k) || plainOn.includes(k);
	const isPlain = (k: string, v: unknown) =>
		(typeof v === 'string' && v !== '') || (!v && plainOn.includes(k));
	const shown = (k: Sub) => f[k] !== undefined;
	const setSub = (k: Sub, v: unknown) => update({ [k]: v }, key(k));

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

	/** Comp/Con needs `detail` on an effect. An effect with no content is removed. */
	function setEffect(k: string, current: object, changes: Record<string, unknown>) {
		const next = { detail: '', ...current, ...changes };
		const empty = Object.values(next).every((x) => x === undefined || x === '');
		update({ [k]: empty ? undefined : next }, key(k));
	}

	function usePlain(k: string, text: string) {
		if (!plainOn.includes(k)) plainOn = [...plainOn, k];
		update({ [k]: text || undefined }, key(k));
	}

	function useStructured(k: string, text: unknown) {
		plainOn = plainOn.filter((x) => x !== k);
		if (text) update({ [k]: { detail: String(text) } });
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
							title={FEATURE_TYPE_HINTS[t]}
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
					<DamageRows value={f.damage} onchange={(v) => update({ damage: v }, key('damage'))} />
				</div>
				<div class="field">
					<span>Range</span>
					<RangeRows value={f.range} onchange={(v) => update({ range: v }, key('range'))} />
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
				{#each ON_KEYS as [k, label] (k)}
					{@const v = f[k] as unknown}
					{#if Array.isArray(v)}
						<div class="md:col-span-2">
							<span class="field-label">{label} (effects)</span>
							<ActiveEffectList value={v} onchange={(l) => update({ [k]: l }, key(k))} />
						</div>
					{:else if isPlain(k, v)}
						<div>
							<RichText {label} lines={1} value={v} onchange={(t) => usePlain(k, t)} />
							<button
								type="button"
								class="text-xs text-surface-400 hover:text-surface-50"
								title="Turn into an active effect with damage, statuses and other parts Comp/Con applies"
								onclick={() => useStructured(k, v)}>Make structured effect</button
							>
						</div>
					{:else if onShown(k)}
						{@const effect = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>}
						<div class="md:col-span-2" role="group" aria-label={label}>
							<div class="mb-0.5 flex items-center justify-between">
								<span class="field-label">{label}</span>
								<button
									type="button"
									class="text-xs text-surface-400 hover:text-surface-50"
									title="Keep only the detail text"
									onclick={() => usePlain(k, String(effect.detail ?? ''))}>Use plain text</button
								>
							</div>
							<div class="border-l-2 border-surface-600 pl-2">
								<ActiveEffectForm value={effect} update={(c) => setEffect(k, effect, c)} />
							</div>
						</div>
					{/if}
				{/each}
			</div>
			{#if ON_KEYS.some(([k]) => !onShown(k))}
				<div class="flex gap-1">
					{#each ON_KEYS.filter(([k]) => !onShown(k)) as [k, label] (k)}
						<button
							type="button"
							class="bg-surface-800 px-1.5 py-0.5 text-xs text-surface-300 hover:text-surface-50"
							onclick={() => (openedOn = [...openedOn, k])}>+ {label}</button
						>
					{/each}
				</div>
			{/if}
		{/if}

		<div class="field">
			<span>Tags</span>
			<TagPicker value={f.tags} onchange={(tags: TagRef[]) => update({ tags })} />
		</div>

		{#each SUBFORMS as [k, label] (k)}
			{#if shown(k)}
				<section class="flex flex-col gap-1">
					<h3 class="section-title">{label}</h3>
					{#if k === 'actions'}
						<ActionList value={f.actions} onchange={(v) => setSub(k, v)} />
					{:else if k === 'bonuses'}
						<BonusList value={f.bonuses} onchange={(v) => setSub(k, v)} />
					{:else if k === 'active_effects'}
						<ActiveEffectList value={f.active_effects} onchange={(v) => setSub(k, v)} />
					{:else if k === 'deployables'}
						<DeployableList value={f.deployables} onchange={(v) => setSub(k, v)} />
					{:else}
						<SynergyList value={f.synergies} onchange={(v) => setSub(k, v)} />
					{/if}
				</section>
			{/if}
		{/each}

		<div class="flex flex-wrap items-center gap-1 border-t border-surface-700 pt-2">
			{#each SUBFORMS.filter(([k]) => !shown(k)) as [k, label] (k)}
				<button
					type="button"
					class="bg-surface-800 px-2 py-0.5 text-xs text-surface-300 hover:text-surface-50"
					onclick={() => setSub(k, [NEW_ITEM[k]()])}>+ {label}</button
				>
			{/each}
			<span class="flex-1"></span>
			<Flags
				value={f}
				update={(c) => update(c)}
				keys={['hide_active', 'deprecated', 'build_feature']}
			/>
		</div>
	</div>
{/if}
