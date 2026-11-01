<script lang="ts">
	import { SYNERGY_HINTS, SYSTEM_TYPE_HINTS } from './hints';
	import RichText from '../RichText.svelte';
	import ChipToggles from './ChipToggles.svelte';
	import {
		asList,
		NEW_ITEM,
		orNone,
		SYNERGY_LOCATIONS,
		SYSTEM_TYPES,
		WEAPON_SIZES,
		WEAPON_TYPES
	} from './options';
	import RowList from './RowList.svelte';

	type Rec = Record<string, unknown>;
	interface Props {
		value: unknown;
		onchange: (value: Rec[] | undefined) => void;
	}

	/** Synergies (ISynergyData): reminders shown where they apply, such as on a Ram. */
	let { value, onchange }: Props = $props();
</script>

<RowList
	cards
	items={asList(value)}
	onchange={(l) => onchange(orNone(l))}
	create={NEW_ITEM.synergies}
	addLabel="Synergy"
	title={(s) => `Shown at: ${asList<string>(s.locations).join(', ') || 'nowhere'}`}
>
	{#snippet row(s, put)}
		<div class="flex flex-col gap-2">
			<ChipToggles
				label="Shown at"
				value={s.locations as string[] | undefined}
				options={SYNERGY_LOCATIONS}
				hints={SYNERGY_HINTS}
				onchange={(v) => put({ ...s, locations: v ?? [] })}
			/>
			<RichText
				label="Detail"
				lines={1}
				value={s.detail}
				onchange={(v) => put({ ...s, detail: v })}
			/>
			<details class="text-xs" open={!!(s.weapon_types || s.weapon_sizes || s.system_types)}>
				<summary class="cursor-pointer text-surface-400">Only for some weapons or systems</summary>
				<div class="mt-1 grid gap-1 md:grid-cols-3">
					<ChipToggles
						label="Weapon types"
						value={s.weapon_types as string[] | undefined}
						options={WEAPON_TYPES}
						onchange={(v) => put({ ...s, weapon_types: v })}
					/>
					<ChipToggles
						label="Weapon sizes"
						value={s.weapon_sizes as string[] | undefined}
						options={WEAPON_SIZES}
						onchange={(v) => put({ ...s, weapon_sizes: v })}
					/>
					<ChipToggles
						label="System types"
						value={s.system_types as string[] | undefined}
						options={SYSTEM_TYPES}
						hints={SYSTEM_TYPE_HINTS}
						onchange={(v) => put({ ...s, system_types: v })}
					/>
				</div>
			</details>
		</div>
	{/snippet}
</RowList>
