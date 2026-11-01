<script lang="ts">
	import { Combobox, Portal, useListCollection } from '@skeletonlabs/skeleton-svelte';

	interface Props {
		value: string;
		options: string[];
		onchange: (value: string) => void;
		label?: string;
		placeholder?: string;
		class?: string;
		/** Text shown in the list for an option, when it differs from the stored value. */
		describe?: (value: string) => string;
		/** Tooltip for an option, saying where or how it applies. */
		hints?: Record<string, string>;
	}

	/**
	 * A dropdown that also takes any text. The list always shows every option,
	 * so picking one never needs a search.
	 */
	let {
		value,
		options,
		onchange,
		label,
		placeholder = '',
		class: cls = '',
		describe,
		hints = {}
	}: Props = $props();

	const collection = $derived(
		useListCollection({ items: options, itemToString: (x) => x, itemToValue: (x) => x })
	);
	const custom = $derived(value !== '' && !options.includes(value));
</script>

<Combobox
	class="field gap-1 {cls}"
	{collection}
	{placeholder}
	inputValue={value}
	value={options.includes(value) ? [value] : []}
	allowCustomValue
	openOnClick
	inputBehavior="none"
	selectionBehavior="preserve"
	positioning={{ sameWidth: false, placement: 'bottom-start' }}
	onInputValueChange={(d) => {
		if ((d.reason === 'input-change' || d.reason === 'item-select') && d.inputValue !== value)
			onchange(d.inputValue);
	}}
	onValueChange={(d) => {
		if (d.value[0] !== undefined && d.value[0] !== value) onchange(d.value[0]);
	}}
>
	{#if label}<Combobox.Label class="field-label">{label}</Combobox.Label>{/if}
	<Combobox.Control>
		<Combobox.Input
			aria-label={label ? undefined : placeholder || undefined}
			class="pr-9 {custom ? 'italic' : ''}"
			title={custom ? 'Custom value' : (hints[value] ?? '')}
		/>
		<Combobox.Trigger />
	</Combobox.Control>
	<Portal>
		<Combobox.Positioner class="z-50">
			<Combobox.Content class="max-h-72 min-w-40 overflow-y-auto">
				{#each options as o (o)}
					<Combobox.Item item={o} title={hints[o]}>
						<Combobox.ItemText
							>{o}{#if describe && describe(o) !== o}<span class="ml-2 text-xs opacity-60"
									>{describe(o)}</span
								>{/if}</Combobox.ItemText
						>
						{#if hints[o]}<span class="text-xs opacity-50" aria-hidden="true">ⓘ</span>{/if}
						<Combobox.ItemIndicator />
					</Combobox.Item>
				{/each}
				<p class="px-2 pt-1 text-xs opacity-60">Or type any value.</p>
			</Combobox.Content>
		</Combobox.Positioner>
	</Portal>
</Combobox>
