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
		class?: string;
	}

	let {
		value,
		onchange,
		label,
		placeholder = '',
		normalize = (v) => v,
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
			{@render toggleButton()}
		</div>
	{/if}
	<div class="flex items-center gap-1">
		{#if split}
			<div class="grid flex-1 grid-cols-3 gap-1">
				{#each TIERS as i (i)}
					<div class="relative">
						<span
							class="pointer-events-none absolute top-0.5 left-1.5 text-[0.6rem] leading-none opacity-50"
							>T{i + 1}</span
						>
						<input
							id="{id}-{i}"
							class="input px-2 pt-2.5 pb-1 text-center font-mono"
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
		{#if !label}{@render toggleButton()}{/if}
	</div>
</div>

{#snippet toggleButton()}
	<button
		type="button"
		class="btn px-1.5 py-0 text-[0.65rem] font-semibold hover:preset-tonal {split
			? 'preset-tonal-primary'
			: 'opacity-60'}"
		title={split ? 'Use one value for all tiers' : 'Set a value per tier'}
		aria-label="{label ?? placeholder} per tier"
		aria-pressed={split}
		onclick={toggle}>{split ? 'per tier' : 'flat'}</button
	>
{/snippet}
