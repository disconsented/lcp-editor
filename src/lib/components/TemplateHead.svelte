<script lang="ts">
	import { usePack, useSelection } from '../client/context';
	import { templateGroups } from '../client/refs';
	import { setName, setRecord } from '../model/ops';
	import IdField from './IdField.svelte';
	import RefGrid from './RefGrid.svelte';

	interface Props {
		file: string;
		index: number;
	}

	let { file, index }: Props = $props();
	const pack = usePack();
	const sel = useSelection();
	const t = $derived((pack.files[file] as Record<string, unknown>[])[index]);
	const key = (k: string) => `${file}:${index}:${k}`;
	const FORCE_TAGS = ['Mech', 'Ship', 'Vehicle', 'Biological', 'Squad', 'Other'];
	const COUNTS = [
		['optionalMin', 'Template min'],
		['optionalMax', 'Template max'],
		['optionalPerTier', 'Template per tier'],
		['optionalClassMin', 'Class min'],
		['optionalClassMax', 'Class max'],
		['optionalClassPerTier', 'Class per tier']
	] as const;

	function update(changes: Record<string, unknown>, k?: string) {
		const next: Record<string, unknown> = { ...t, ...changes };
		for (const [n, v] of Object.entries(changes)) if (v === undefined) delete next[n];
		pack.apply(setRecord(pack.files, file, index, next), k);
	}

	const prohibited = $derived(new Set((t.prohibitTemplates as string[] | undefined) ?? []));
	const groups = $derived(templateGroups(pack.files, pack.external, String(t.id)));
	let showProhibit = $state(false);
</script>

<div class="flex flex-col gap-3">
	<label class="field">
		<span>Template name</span>
		<input
			class="input text-lg font-semibold"
			value={String(t.name ?? '')}
			oninput={(e) => {
				const op = setName(pack.files, file, index, e.currentTarget.value);
				pack.apply(op, key('name'));
				sel.follow(op.at);
			}}
		/>
	</label>
	<IdField {file} {index} />
	<label class="field">
		<span>Description</span>
		<textarea
			class="textarea"
			rows="3"
			value={String(t.description ?? '')}
			oninput={(e) => update({ description: e.currentTarget.value }, key('description'))}
		></textarea>
	</label>
	<div class="grid gap-3 md:grid-cols-[1fr_12rem]">
		<label class="field">
			<span>Caveat</span>
			<input
				class="input"
				value={String(t.caveat ?? '')}
				oninput={(e) => update({ caveat: e.currentTarget.value || undefined }, key('caveat'))}
			/>
		</label>
		<label class="field">
			<span>Force tag</span>
			<select
				class="select"
				value={String(t.forceTag ?? '')}
				onchange={(e) => update({ forceTag: e.currentTarget.value || undefined })}
			>
				<option value="">None</option>
				{#each FORCE_TAGS as tag (tag)}<option>{tag}</option>{/each}
			</select>
		</label>
	</div>
	<div class="grid grid-cols-3 gap-2 md:grid-cols-6">
		{#each COUNTS as [k, label] (k)}
			<label class="field">
				<span>{label}</span>
				<input
					class="input"
					type="number"
					min="0"
					value={t[k] ?? ''}
					oninput={(e) =>
						update(
							{ [k]: e.currentTarget.value === '' ? undefined : Number(e.currentTarget.value) },
							key(k)
						)}
				/>
			</label>
		{/each}
	</div>
	<div class="field">
		<span>Cannot combine with</span>
		<div class="flex flex-wrap items-center gap-1">
			{#each [...prohibited] as id (id)}
				{@const entry = groups.flatMap((g) => g.entries).find((e) => e.id === id)}
				<span class="chip preset-filled-secondary-500">{entry?.name ?? id}</span>
			{/each}
			<button
				type="button"
				class="btn preset-tonal btn-sm"
				onclick={() => (showProhibit = !showProhibit)}
			>
				{showProhibit ? 'Done' : 'Edit'}
			</button>
		</div>
		{#if showProhibit}
			<div class="card preset-outlined-surface-500 p-3">
				<RefGrid
					{groups}
					selected={prohibited}
					ontoggle={(e) => {
						const list = [...prohibited];
						update({
							prohibitTemplates: prohibited.has(e.id)
								? list.filter((x) => x !== e.id)
								: [...list, e.id]
						});
					}}
				/>
			</div>
		{/if}
	</div>
</div>
