<script lang="ts">
	import { untrack } from 'svelte';
	import { formatCell, isPerTier, parseCell, parseTiers, tierCells, type TierValue } from './tiers';

	interface Props {
		value: unknown;
		onchange: (value: TierValue | undefined) => void;
		label?: string;
		placeholder?: string;
		/** Shapes the value before it is written (NPC size is always per tier). */
		normalize?: (value: TierValue | undefined) => TierValue | undefined;
		/** False for values that are never per tier (a cost, a count). */
		tierable?: boolean;
		class?: string;
	}

	let {
		value,
		onchange,
		label,
		placeholder = '',
		normalize = (v) => v,
		tierable = true,
		class: cls = ''
	}: Props = $props();

	const TIERS = [0, 1, 2];
	const id = $props.id();

	// Local text, so a half-typed value is not reformatted under the cursor.
	let split = $state(untrack(() => isPerTier(value)));
	let flat = $state(untrack(() => formatCell(tierCells(value)[0])));
	let cells = $state(untrack(() => tierCells(value).map(formatCell)));
	/** The last value this field wrote; a different value came from outside. */
	let written = JSON.stringify(untrack(() => value));

	$effect(() => {
		const json = JSON.stringify(value);
		if (json === written) return;
		written = json;
		untrack(() => {
			if (isPerTier(value)) split = true;
			else if (!Array.isArray(value)) split = false;
			flat = formatCell(tierCells(value)[0]);
			cells = tierCells(value).map(formatCell);
		});
	});

	function write(v: TierValue | undefined) {
		const out = normalize(v);
		written = JSON.stringify(out);
		onchange(out);
	}

	function inputFlat(text: string) {
		flat = text;
		write(parseTiers(text));
	}

	/** `2/3/4` typed in the flat box shows as tiers once the box is left. */
	function leaveFlat() {
		const v = parseTiers(flat);
		if (!isPerTier(v)) return;
		split = true;
		cells = v.map(formatCell);
	}

	function inputCell(i: number, text: string) {
		cells[i] = text;
		const parsed = cells.map(parseCell);
		write(parsed.every((c) => c === undefined) ? undefined : parsed.map((c) => c ?? 0));
	}

	function toggle() {
		if (split) {
			split = false;
			flat = cells[0];
			write(parseCell(cells[0]));
		} else {
			split = true;
			cells = [flat, flat, flat];
			const v = parseCell(flat);
			if (v !== undefined) write([v, v, v]);
		}
	}
</script>

<div class="field {cls}">
	{#if label}
		<div class="flex items-center justify-between gap-1">
			<label class="field-label" for="{id}-0">{label}</label>
			{#if tierable}{@render toggleButton()}{/if}
		</div>
	{/if}
	<div class="flex items-center gap-1">
		{#if split}
			<div class="grid flex-1 grid-cols-3 gap-1">
				{#each TIERS as i (i)}
					<div class="relative">
						<span
							class="pointer-events-none absolute top-1/2 left-1.5 -translate-y-1/2 text-[0.55rem] font-bold text-surface-400"
							>T{i + 1}</span
						>
						<input
							id="{id}-{i}"
							class="input pr-1.5 pl-5 text-center font-mono"
							aria-label="{label ?? placeholder} tier {i + 1}"
							value={cells[i]}
							oninput={(e) => inputCell(i, e.currentTarget.value)}
						/>
					</div>
				{/each}
			</div>
		{:else}
			<input
				id="{id}-0"
				class="input flex-1 font-mono"
				aria-label={label ?? placeholder}
				{placeholder}
				value={flat}
				oninput={(e) => inputFlat(e.currentTarget.value)}
				onblur={leaveFlat}
			/>
		{/if}
		{#if !label && tierable}{@render toggleButton()}{/if}
	</div>
</div>

{#snippet toggleButton()}
	<div
		class="inline-flex shrink-0 overflow-hidden rounded-base text-[0.6rem] font-bold tracking-wider uppercase ring-1 ring-surface-600"
		role="group"
		aria-label="{label ?? placeholder} tiers"
	>
		{#each [false, true] as tiered (tiered)}
			<button
				type="button"
				class="px-1.5 py-px {split === tiered
					? 'bg-surface-500 text-surface-50'
					: 'text-surface-400 hover:bg-surface-800 hover:text-surface-100'}"
				title={tiered ? 'Set a value per tier' : 'Use one value for all tiers'}
				aria-label="{label ?? placeholder} {tiered ? 'per tier' : 'flat'}"
				aria-pressed={split === tiered}
				onclick={() => split !== tiered && toggle()}>{tiered ? 'Tiers' : 'Flat'}</button
			>
		{/each}
	</div>
{/snippet}
