<script lang="ts">
	import type { RefGroup } from '../client/refs';
	import type { RefEntry } from '../core/core';

	interface Props {
		groups: RefGroup[];
		/** IDs already chosen. They show as selected and a click removes them. */
		selected: Set<string>;
		ontoggle: (entry: RefEntry) => void;
		label?: (entry: RefEntry) => string;
	}

	let { groups, selected, ontoggle, label = (e) => e.name }: Props = $props();
	let filter = $state('');

	const visible = $derived(
		groups
			.map((g) => ({
				...g,
				entries: filter
					? g.entries.filter((e) =>
							`${e.name} ${e.id}`.toLowerCase().includes(filter.toLowerCase())
						)
					: g.entries
			}))
			.filter((g) => g.entries.length)
	);
</script>

<div class="flex flex-col gap-2">
	<input class="input-sm input max-w-60" placeholder="Filter (optional)" bind:value={filter} />
	{#each visible as group (group.label)}
		<div>
			<div class="mb-1 text-xs font-semibold uppercase opacity-60">{group.label}</div>
			<div class="flex flex-wrap gap-1">
				{#each group.entries as e (group.label + e.id)}
					<button
						type="button"
						class="chip {selected.has(e.id) ? 'preset-filled-primary-500' : 'preset-tonal'}"
						title="{e.id}{e.description ? '\n\n' + e.description : ''}"
						onclick={() => ontoggle(e)}
					>
						{label(e)}
					</button>
				{/each}
			</div>
		</div>
	{/each}
</div>
