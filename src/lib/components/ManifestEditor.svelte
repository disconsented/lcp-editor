<script lang="ts">
	import { LOCAL } from '#lib/client/backend.ts';
	import RichText from './RichText.svelte';
	import { usePack } from '../client/context';
	import { MANIFEST } from '../model/files';
	import type { Dependency, Manifest } from '../model/types';
	import IssueList from './IssueList.svelte';

	const pack = usePack();
	const m = $derived((pack.files[MANIFEST] as Manifest | undefined) ?? ({} as Manifest));
	const deps = $derived(m.dependencies ?? []);
	const history = $derived(m.version_history ?? []);

	function update(changes: Partial<Manifest>, key?: string) {
		const next: Record<string, unknown> = { ...m, ...changes };
		for (const [k, v] of Object.entries(changes)) if (v === undefined || v === '') delete next[k];
		pack.apply(
			{ files: { ...pack.files, [MANIFEST]: next }, changed: [MANIFEST], removed: [] },
			key
		);
	}

	const TEXT: [keyof Manifest, string][] = [
		['name', 'Name'],
		['author', 'Author'],
		['version', 'Version'],
		['item_prefix', 'Item prefix (goes into new IDs)'],
		['website', 'Website'],
		['image_url', 'Image URL']
	];

	/** Raises the last number of the version and opens a change log entry for it. */
	function bump() {
		const parts = String(m.version ?? '0.0.0').split('.');
		const last = Number(parts.at(-1));
		parts[parts.length - 1] = String(Number.isFinite(last) ? last + 1 : 1);
		const version = parts.join('.');
		const date = new Date().toISOString().slice(0, 10);
		update({ version, version_history: [{ version, date, changes: [''] }, ...history] });
	}

	const loaded = $derived(
		pack.deps.map((d) => {
			const dm = d.files[MANIFEST] as Manifest | undefined;
			return { name: dm?.name ?? d.name, version: dm?.version ?? '', link: dm?.website };
		})
	);

	function toggleDep(dep: Dependency) {
		const has = deps.some((d) => d.name === dep.name);
		update({
			dependencies: has
				? deps.filter((d) => d.name !== dep.name)
				: [
						...deps,
						{ name: dep.name, version: dep.version, ...(dep.link ? { link: dep.link } : {}) }
					]
		});
	}

	const issues = $derived(pack.issues.filter((i) => i.file === MANIFEST));
</script>

<div class="flex flex-col gap-4">
	<h2 class="h4">Pack</h2>
	{#if !pack.files[MANIFEST]}
		<div class="card preset-tonal-warning p-3">
			This pack has no lcp_manifest.json. Fill in the fields below to make one.
		</div>
	{/if}
	<div class="grid gap-2 md:grid-cols-2">
		{#each TEXT as [k, label] (k)}
			<label class="field">
				<span>{label}</span>
				<div class="flex gap-1">
					<input
						class="input"
						value={String(m[k] ?? '')}
						oninput={(e) => update({ [k]: e.currentTarget.value }, `manifest:${k}`)}
					/>
					{#if k === 'version'}
						<button type="button" class="btn preset-tonal btn-sm" onclick={bump}>Bump</button>
					{/if}
				</div>
			</label>
		{/each}
		<div class="md:col-span-2">
			<RichText
				label="Description"
				value={m.description}
				onchange={(v) => update({ description: v }, 'manifest:description')}
			/>
		</div>
		<label class="flex items-center gap-2 text-sm">
			<input
				type="checkbox"
				class="checkbox"
				checked={!!m.v3}
				onchange={(e) => update({ v3: e.currentTarget.checked || undefined })}
			/>
			Comp/Con v3 pack
		</label>
	</div>

	<section class="flex flex-col gap-2">
		<h3 class="h5">Dependencies</h3>
		{#if loaded.length}
			<div class="flex flex-wrap gap-1">
				{#each loaded as d (d.name)}
					<button
						type="button"
						class="chip {deps.some((x) => x.name === d.name)
							? 'preset-filled-primary-500'
							: 'preset-tonal'}"
						onclick={() => toggleDep(d)}>{d.name} {d.version}</button
					>
				{/each}
			</div>
		{:else if LOCAL}
			<p class="text-sm opacity-70">
				Start the editor with <code>--deps &lt;folder&gt;</code> to pick from other packs here.
			</p>
		{/if}
		{#each deps as d, i (i)}
			<div class="grid grid-cols-[1fr_8rem_1fr_auto] gap-1">
				{#each ['name', 'version', 'link'] as const as k (k)}
					<input
						class="input"
						placeholder={k}
						aria-label="Dependency {k}"
						value={d[k] ?? ''}
						oninput={(e) =>
							update(
								{
									dependencies: deps.map((x, j) =>
										j === i ? { ...x, [k]: e.currentTarget.value || undefined } : x
									) as Dependency[]
								},
								`manifest:dep${i}${k}`
							)}
					/>
				{/each}
				<button
					type="button"
					class="btn-icon preset-tonal btn-icon-sm"
					aria-label="Remove dependency"
					onclick={() => update({ dependencies: deps.filter((_, j) => j !== i) })}>✕</button
				>
			</div>
		{/each}
		<button
			type="button"
			class="btn self-start preset-tonal btn-sm"
			onclick={() => update({ dependencies: [...deps, { name: '', version: '' }] })}
			>+ Dependency</button
		>
	</section>

	<section class="flex flex-col gap-2">
		<h3 class="h5">Change log</h3>
		{#each history as h, i (i)}
			<div class="grid grid-cols-[8rem_10rem_1fr_auto] gap-1">
				<input
					class="input"
					aria-label="Version"
					value={h.version}
					oninput={(e) =>
						update(
							{
								version_history: history.map((x, j) =>
									j === i ? { ...x, version: e.currentTarget.value } : x
								)
							},
							`manifest:h${i}v`
						)}
				/>
				<input
					class="input"
					type="date"
					aria-label="Date"
					value={h.date ?? ''}
					oninput={(e) =>
						update({
							version_history: history.map((x, j) =>
								j === i ? { ...x, date: e.currentTarget.value || undefined } : x
							)
						})}
				/>
				<textarea
					class="textarea"
					rows={Math.max(1, h.changes.length)}
					aria-label="Changes, one per line"
					value={h.changes.join('\n')}
					oninput={(e) =>
						update(
							{
								version_history: history.map((x, j) =>
									j === i ? { ...x, changes: e.currentTarget.value.split('\n') } : x
								)
							},
							`manifest:h${i}c`
						)}></textarea>
				<button
					type="button"
					class="btn-icon preset-tonal btn-icon-sm"
					aria-label="Remove entry"
					onclick={() => update({ version_history: history.filter((_, j) => j !== i) })}>✕</button
				>
			</div>
		{/each}
	</section>
	<IssueList {issues} />
</div>
