<script lang="ts">
	import { DURATION_HINTS, OTHER_HINTS, RESIST_HINTS, SAVE_HINTS } from './hints';
	import { usePack } from '../../client/context';
	import { statusGroups } from '../../client/refs';
	import ChoiceInput from '../ChoiceInput.svelte';
	import TierInput from '../TierInput.svelte';
	import DamageRows from './DamageRows.svelte';
	import {
		asList,
		DURATIONS,
		orNone,
		OTHER_TYPES,
		RESIST_TYPES,
		SAVES,
		TARGETS,
		NEW_ITEM
	} from './options';
	import RangeRows from './RangeRows.svelte';
	import RowList from './RowList.svelte';

	type Rec = Record<string, unknown>;
	interface Props {
		/** An action or active effect; the fields below are shared by both. */
		value: Rec;
		update: (changes: Rec) => void;
	}

	let { value, update }: Props = $props();
	const pack = usePack();

	const statuses = $derived(statusGroups(pack.files).flatMap((g) => g.entries));
	const statusName = $derived(new Map(statuses.map((s) => [s.id, s.name])));

	const SECTIONS = [
		['damage', 'Damage'],
		['bonus_damage', 'Bonus damage'],
		['range', 'Range'],
		['add_status', 'Status'],
		['add_resist', 'Resistance'],
		['add_special', 'Special status'],
		['add_other', 'Other effect'],
		['remove_special', 'Remove special'],
		['save', 'Save']
	] as const;
	type Key = (typeof SECTIONS)[number][0];

	/** Sections opened in this form but still empty. */
	let opened = $state<Key[]>([]);
	const shown = (k: Key) => value[k] !== undefined || opened.includes(k);
	const set = (k: Key) => (v: unknown) => {
		if (v === undefined) opened = opened.filter((x) => x !== k);
		update({ [k]: v });
	};

	/** Opens a section; a list section starts with one item. */
	function open(k: Key) {
		if (k in NEW_ITEM) update({ [k]: [NEW_ITEM[k as keyof typeof NEW_ITEM]()] });
		else opened = [...opened, k];
	}

	const KINDS = ['resistance', 'immunity', 'vulnerability'] as const;
	const KIND_HINTS = {
		resistance: 'Takes half damage of this type.',
		immunity: 'Takes no damage or effect of this type or status.',
		vulnerability: 'Takes double damage of this type.'
	};
	const resistKind = (r: Rec) => KINDS.find((k) => r[k] !== undefined) ?? 'resistance';
</script>

<div class="flex flex-col gap-2">
	{#if shown('damage')}
		<div class="field">
			<span>Damage</span>
			<DamageRows value={value.damage} onchange={set('damage')} />
		</div>
	{/if}
	{#if shown('bonus_damage')}
		<div class="field">
			<span>Bonus damage</span>
			<DamageRows
				value={value.bonus_damage}
				addLabel="Bonus damage"
				onchange={set('bonus_damage')}
			/>
		</div>
	{/if}
	{#if shown('range')}
		<div class="field">
			<span>Range</span>
			<RangeRows value={value.range} onchange={set('range')} />
		</div>
	{/if}

	{#if shown('add_status')}
		<div class="field">
			<span>Adds status</span>
			<RowList
				items={asList(value.add_status)}
				onchange={(l) => set('add_status')(orNone(l))}
				create={NEW_ITEM.add_status}
				addLabel="Status"
			>
				{#snippet row(s, put)}
					<div class="grid grid-cols-2 gap-1 md:grid-cols-4">
						<ChoiceInput
							placeholder="Status"
							value={String(s.id ?? '')}
							options={statuses.map((x) => x.id)}
							describe={(id) => statusName.get(id) ?? id}
							onchange={(v) => put({ ...s, id: v })}
						/>
						<ChoiceInput
							placeholder="Target"
							value={String(s.target ?? '')}
							options={TARGETS}
							onchange={(v) => put({ ...s, target: v || undefined })}
						/>
						<ChoiceInput
							placeholder="Lasts until"
							value={String(s.duration ?? '')}
							options={DURATIONS}
							hints={DURATION_HINTS}
							onchange={(v) => put({ ...s, duration: v || undefined })}
						/>
						<ChoiceInput
							placeholder="Save to avoid"
							value={String(s.save ?? '')}
							options={SAVES}
							hints={SAVE_HINTS}
							onchange={(v) => put({ ...s, save: v || undefined })}
						/>
					</div>
				{/snippet}
			</RowList>
		</div>
	{/if}

	{#if shown('add_resist')}
		<div class="field">
			<span>Adds resistance</span>
			<RowList
				items={asList(value.add_resist)}
				onchange={(l) => set('add_resist')(orNone(l))}
				create={NEW_ITEM.add_resist}
				addLabel="Resistance"
			>
				{#snippet row(r, put)}
					{@const kind = resistKind(r)}
					<div class="grid grid-cols-3 gap-1">
						<ChoiceInput
							value={kind}
							options={[...KINDS]}
							hints={KIND_HINTS}
							onchange={(k) => {
								const { [kind]: v, ...rest } = r;
								put({ ...rest, [k]: v });
							}}
						/>
						<ChoiceInput
							placeholder="Damage type or status"
							value={String(r[kind] ?? '')}
							options={kind === 'immunity'
								? [...RESIST_TYPES, ...statuses.map((x) => x.id)]
								: RESIST_TYPES}
							hints={RESIST_HINTS}
							describe={(id) => statusName.get(id) ?? id}
							onchange={(v) => put({ ...r, [kind]: v })}
						/>
						<ChoiceInput
							placeholder="Target"
							value={String(r.target ?? '')}
							options={TARGETS}
							onchange={(v) => put({ ...r, target: v || undefined })}
						/>
					</div>
				{/snippet}
			</RowList>
		</div>
	{/if}

	{#if shown('add_special')}
		<div class="field">
			<span>Adds special status</span>
			<RowList
				items={asList(value.add_special)}
				onchange={(l) => set('add_special')(orNone(l))}
				create={NEW_ITEM.add_special}
				addLabel="Special status"
			>
				{#snippet row(s, put)}
					<div class="grid grid-cols-2 gap-1 md:grid-cols-[1fr_2fr_8rem_10rem]">
						<input
							class="input"
							placeholder="Name, e.g. Marked"
							aria-label="Special status name"
							value={String(s.attribute ?? '')}
							oninput={(e) => put({ ...s, attribute: e.currentTarget.value })}
						/>
						<input
							class="input"
							placeholder="What it does"
							aria-label="Special status detail"
							value={String(s.detail ?? '')}
							oninput={(e) => put({ ...s, detail: e.currentTarget.value || undefined })}
						/>
						<ChoiceInput
							placeholder="Target"
							value={String(s.target ?? '')}
							options={TARGETS}
							onchange={(v) => put({ ...s, target: v || undefined })}
						/>
						<ChoiceInput
							placeholder="Lasts until"
							value={String(s.duration ?? '')}
							options={DURATIONS}
							hints={DURATION_HINTS}
							onchange={(v) => put({ ...s, duration: v || undefined })}
						/>
					</div>
				{/snippet}
			</RowList>
		</div>
	{/if}

	{#if shown('add_other')}
		<div class="field">
			<span>Other effects</span>
			<RowList
				items={asList(value.add_other)}
				onchange={(l) => set('add_other')(orNone(l))}
				create={NEW_ITEM.add_other}
				addLabel="Other effect"
			>
				{#snippet row(o, put)}
					<div class="grid grid-cols-[8rem_1fr_8rem] gap-1">
						<ChoiceInput
							value={String(o.type ?? '')}
							options={OTHER_TYPES}
							hints={OTHER_HINTS}
							onchange={(v) => put({ ...o, type: v })}
						/>
						<TierInput value={o.val} placeholder="Amount" onchange={(v) => put({ ...o, val: v })} />
						<ChoiceInput
							placeholder="Target"
							value={String(o.target ?? '')}
							options={TARGETS}
							onchange={(v) => put({ ...o, target: v || undefined })}
						/>
					</div>
				{/snippet}
			</RowList>
		</div>
	{/if}

	{#if shown('remove_special')}
		<label class="field">
			<span>Removes special statuses (comma separated)</span>
			<input
				class="input"
				value={Array.isArray(value.remove_special) ? value.remove_special.join(', ') : ''}
				onchange={(e) => {
					const list = e.currentTarget.value
						.split(',')
						.map((x) => x.trim())
						.filter(Boolean);
					update({ remove_special: list.length ? list : undefined });
				}}
			/>
		</label>
	{/if}

	{#if shown('save')}
		<ChoiceInput
			label="Save"
			placeholder="Stat"
			value={typeof value.save === 'object' && value.save
				? String((value.save as Rec).stat ?? '')
				: String(value.save ?? '')}
			options={SAVES}
			hints={SAVE_HINTS}
			onchange={(v) =>
				set('save')(
					typeof value.save === 'object' && value.save
						? { ...(value.save as Rec), stat: v }
						: v || undefined
				)}
		/>
	{/if}

	{#if SECTIONS.some(([k]) => !shown(k))}
		<div class="flex flex-wrap items-center gap-1">
			<span class="text-[0.65rem] font-bold tracking-wider text-surface-400 uppercase">Add</span>
			{#each SECTIONS.filter(([k]) => !shown(k)) as [k, label] (k)}
				<button
					type="button"
					class="bg-surface-800 px-1.5 py-0.5 text-xs text-surface-300 hover:text-surface-50"
					onclick={() => open(k)}>+ {label}</button
				>
			{/each}
		</div>
	{/if}
</div>
