<script lang="ts">
	import { BONUS_HINTS, DAMAGE_HINTS, RANGE_HINTS, type Hints } from './hints';
	import ChoiceInput from '../ChoiceInput.svelte';
	import TierInput from '../TierInput.svelte';
	import ChipToggles from './ChipToggles.svelte';
	import {
		asList,
		NEW_ITEM,
		BONUS_IDS,
		DAMAGE_TYPES,
		orNone,
		RANGE_TYPES,
		WEAPON_SIZES,
		WEAPON_TYPES
	} from './options';
	import RowList from './RowList.svelte';

	type Rec = Record<string, unknown>;
	interface Props {
		value: unknown;
		onchange: (value: Rec[] | undefined) => void;
	}

	/** Bonuses (IBonusData): changes to stats while the feature is installed. */
	let { value, onchange }: Props = $props();

	/** How the value combines with the stat, as Comp/Con's v2compat.ts maps V2's bonus/replace/override. */
	const MODES = [
		{ label: 'Add', title: 'Add to the stat', flags: {} },
		{ label: 'Replace', title: 'Replace the stat', flags: { replace: true } },
		{
			label: 'Override',
			title: 'Replace the stat and ignore other bonuses',
			flags: { replace: true, overwrite: true }
		}
	];
	const KNOWN = [
		'id',
		'val',
		'replace',
		'overwrite',
		'damage_types',
		'range_types',
		'weapon_types',
		'weapon_sizes'
	];
	/** Keys outside the schema, such as `accuracy`, are kept and listed. */
	const extra = (b: Rec) =>
		Object.entries(b)
			.filter(([k]) => !KNOWN.includes(k))
			.map(([k, v]) => `${k}: ${JSON.stringify(v)}`);
	const modeOf = (b: Rec) => (b.overwrite ? 2 : b.replace ? 1 : 0);
	const FILTERS: [string, string, string[], Hints?][] = [
		['damage_types', 'Damage types', DAMAGE_TYPES, DAMAGE_HINTS],
		['range_types', 'Range types', RANGE_TYPES, RANGE_HINTS],
		['weapon_types', 'Weapon types', WEAPON_TYPES],
		['weapon_sizes', 'Weapon sizes', WEAPON_SIZES]
	];
</script>

<RowList
	items={asList(value)}
	onchange={(l) => onchange(orNone(l))}
	create={NEW_ITEM.bonuses}
	addLabel="Bonus"
>
	{#snippet row(b, put)}
		{@const filtered = FILTERS.filter(([k]) => b[k] !== undefined)}
		<div class="flex flex-col gap-1">
			<div class="flex items-start gap-1">
				<ChoiceInput
					class="w-44 shrink-0"
					placeholder="Bonus"
					value={String(b.id ?? '')}
					options={BONUS_IDS}
					hints={BONUS_HINTS}
					onchange={(v) => put({ ...b, id: v })}
				/>
				<TierInput
					class="flex-1"
					value={b.val}
					placeholder="Value, e.g. 2"
					onchange={(v) => put({ ...b, val: v })}
				/>
				<div class="mt-1 flex shrink-0 ring-1 ring-surface-600" role="radiogroup" aria-label="Mode">
					{#each MODES as m, n (m.label)}
						<button
							type="button"
							role="radio"
							aria-checked={modeOf(b) === n}
							title={m.title}
							class="px-1.5 py-0.5 text-[0.65rem] font-bold uppercase {modeOf(b) === n
								? 'bg-surface-500 text-surface-50'
								: 'text-surface-400 hover:text-surface-100'}"
							onclick={() => {
								const { replace: _r, overwrite: _o, ...rest } = b;
								put({ ...rest, ...m.flags });
							}}>{m.label}</button
						>
					{/each}
				</div>
			</div>
			{#if extra(b).length}
				<p class="pl-1 text-xs text-surface-400" title="Kept as is; not part of the bonus schema">
					Also: <code>{extra(b).join(', ')}</code>
				</p>
			{/if}
			<details class="pl-1 text-xs" open={filtered.length > 0}>
				<summary class="cursor-pointer text-surface-400">
					Only for: {filtered.map(([, l]) => l.toLowerCase()).join(', ') || 'everything'}
				</summary>
				<div class="mt-1 grid gap-1 md:grid-cols-2">
					{#each FILTERS as [k, label, options, hints] (k)}
						<ChipToggles
							{label}
							value={b[k] as string[] | undefined}
							{options}
							{hints}
							onchange={(v) => put({ ...b, [k]: v })}
						/>
					{/each}
				</div>
			</details>
		</div>
	{/snippet}
</RowList>
