<script lang="ts">
	import { Toast, createToaster } from '@skeletonlabs/skeleton-svelte';
	import { onMount } from 'svelte';
	import { collections } from '#lib/client/catalog.ts';
	import { setPack, setSelection } from '#lib/client/context.ts';
	import { PackStore } from '#lib/client/pack.svelte.ts';
	import { Selection } from '#lib/client/selection.svelte.ts';
	import CollectionEditor from '#lib/components/CollectionEditor.svelte';
	import CollectionsOverview from '#lib/components/CollectionsOverview.svelte';
	import CommandPalette from '#lib/components/CommandPalette.svelte';
	import IssuesView from '#lib/components/IssuesView.svelte';
	import ListEditor from '#lib/components/ListEditor.svelte';
	import ManifestEditor from '#lib/components/ManifestEditor.svelte';
	import Nav from '#lib/components/Nav.svelte';
	import RawFileEditor from '#lib/components/RawFileEditor.svelte';
	import { detectNpcFormat } from '#lib/convert/convert.ts';
	import { fileKind, listKinds, MANIFEST, type ListKind } from '#lib/model/files.ts';
	import { addFeature, duplicate } from '#lib/model/ops.ts';
	import { npcFeatureTypes } from '#lib/model/types.ts';

	const pack = setPack(new PackStore());
	const sel = setSelection(new Selection());
	const toaster = createToaster({ placement: 'bottom-end' });

	let ready = $state(false);
	let palette = $state(false);
	let fileInput: HTMLInputElement | undefined = $state();

	onMount(() => {
		void pack.load().then(() => (ready = true));
		pack.connect();
		const flush = () => void pack.flush();
		addEventListener('beforeunload', flush);
		return () => {
			pack.disconnect();
			removeEventListener('beforeunload', flush);
		};
	});

	// Tell the author when a file changed on disk, so LLM edits are visible.
	$effect(() => {
		if (pack.remoteChanges && pack.lastRemoteFile) {
			toaster.info({
				title: 'Updated from disk',
				description: pack.lastRemoteFile,
				duration: 2000
			});
		}
	});

	const format = $derived(detectNpcFormat(pack.files));
	const manifest = $derived(pack.files[MANIFEST] as { name?: string } | undefined);
	const errors = $derived(pack.issues.filter((i) => i.severity === 'error').length);
	const view = $derived(sel.view);
	const viewFileExists = $derived(!!view.file && view.file in pack.files);

	async function convert() {
		const warnings = await pack.convertToV3();
		toaster.success({
			title: 'Converted to V3',
			description: warnings.length
				? `${warnings.length} notes: ${warnings
						.slice(0, 3)
						.map((w) => `${w.id ?? ''} ${w.message}`)
						.join('; ')}`
				: 'No notes.'
		});
	}

	async function importFile(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0];
		if (!file) return;
		if (!confirm(`Replace every file in ${pack.dir} with ${file.name}?`)) return;
		try {
			await pack.importLcp(file);
			toaster.success({ title: `Imported ${file.name}` });
		} catch (err) {
			toaster.error({ title: 'Import failed', description: (err as Error).message });
		}
	}

	/** Saves pending edits first, so the export has them. */
	async function download(format: 'v2' | 'v3') {
		await pack.flush();
		const a = document.createElement('a');
		a.href = `/api/export?format=${format}`;
		a.download = '';
		a.click();
	}

	const inText = (t: EventTarget | null) =>
		t instanceof HTMLElement &&
		(t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

	function keydown(e: KeyboardEvent) {
		const mod = e.ctrlKey || e.metaKey;
		if (mod && e.key.toLowerCase() === 'k') {
			e.preventDefault();
			palette = true;
		} else if (mod && e.key.toLowerCase() === 'z') {
			e.preventDefault();
			if (e.shiftKey) pack.redo();
			else pack.undo();
		} else if (mod && e.key.toLowerCase() === 'y') {
			e.preventDefault();
			pack.redo();
		} else if (mod && e.key.toLowerCase() === 's') {
			e.preventDefault();
			void pack.flush();
		} else if (mod && e.key.toLowerCase() === 'd' && view.file && view.index !== undefined) {
			e.preventDefault();
			const op = duplicate(pack.files, view.file, view.index);
			pack.apply(op);
			sel.follow(op.at, true);
		} else if (
			e.altKey &&
			/^[1-5]$/.test(e.key) &&
			view.file &&
			fileKind(view.file).endsWith('_collection')
		) {
			e.preventDefault();
			const op = addFeature(pack.files, view.file, npcFeatureTypes[Number(e.key) - 1], false);
			pack.apply(op);
			sel.follow(op.at, true);
		} else if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && view.file) {
			const c = collections(pack.files).find((x) => x.file === view.file);
			if (!c?.features.length) return;
			e.preventDefault();
			const order = c.features.map((f) => f.index);
			const at = view.index === undefined ? -1 : order.indexOf(view.index);
			const next = e.key === 'ArrowDown' ? Math.min(at + 1, order.length - 1) : Math.max(at - 1, 0);
			sel.go({ ...view, index: order[next] }, !inText(e.target));
		}
	}
</script>

<svelte:window onkeydown={keydown} />
<svelte:head><title>{manifest?.name ?? 'LCP editor'}</title></svelte:head>

<div class="grid h-screen grid-rows-[auto_minmax(0,1fr)] overflow-hidden">
	<header
		class="flex min-w-0 flex-wrap items-center gap-2 border-b border-surface-500/30 bg-surface-100-900 px-3 py-2"
	>
		<strong class="truncate">{manifest?.name ?? 'Untitled pack'}</strong>
		<code class="hidden max-w-80 min-w-0 truncate text-xs opacity-60 xl:inline" title={pack.dir}
			>{pack.dir}</code
		>
		<span class="flex-1"></span>
		<span
			class="badge {pack.connected ? 'preset-tonal-success' : 'preset-filled-error-500'}"
			title={pack.connected ? 'Watching the folder for changes' : 'Not connected to the server'}
		>
			{pack.connected ? (pack.saving ? 'saving' : 'live') : 'offline'}
		</span>
		{#if pack.saveError}<span class="badge preset-filled-error-500" title={pack.saveError}
				>save failed</span
			>{/if}
		<button
			type="button"
			class="btn preset-tonal btn-sm"
			disabled={!pack.history.undo}
			onclick={() => pack.undo()}
			title="Undo (Ctrl+Z)">↶</button
		>
		<button
			type="button"
			class="btn preset-tonal btn-sm"
			disabled={!pack.history.redo}
			onclick={() => pack.redo()}
			title="Redo (Ctrl+Shift+Z)">↷</button
		>
		<button type="button" class="btn preset-tonal btn-sm" onclick={() => (palette = true)}
			>Go to <kbd class="kbd">Ctrl K</kbd></button
		>
		<button
			type="button"
			class="btn btn-sm {errors ? 'preset-filled-error-500' : 'preset-tonal'}"
			onclick={() => sel.go({ section: 'issues' })}>{pack.issues.length} issues</button
		>
		<button type="button" class="btn preset-tonal btn-sm" onclick={() => fileInput?.click()}
			>Import .lcp</button
		>
		<input
			type="file"
			accept=".lcp,.zip"
			class="hidden"
			bind:this={fileInput}
			onchange={importFile}
		/>
		<button
			type="button"
			class="btn preset-filled-primary-500 btn-sm"
			onclick={() => download('v3')}>Export V3</button
		>
		<button
			type="button"
			class="btn preset-tonal btn-sm"
			title="V2 layout for Foundry (foundryvtt-lancer)"
			onclick={() => download('v2')}>Export V2</button
		>
	</header>

	<div class="grid min-h-0 grid-cols-[16rem_minmax(0,1fr)]">
		<aside class="overflow-y-auto border-r border-surface-500/30">
			<Nav />
		</aside>
		<main class="overflow-y-auto p-4">
			{#if format === 'v2' || format === 'mixed'}
				<div class="mb-4 flex items-center gap-3 card preset-tonal-warning p-3">
					<span class="flex-1">
						This pack has NPC data in the V2 layout. The editor works on V3 collections.
					</span>
					<button type="button" class="btn preset-filled-warning-500" onclick={convert}
						>Convert folder to V3</button
					>
				</div>
			{/if}
			{#each pack.conflicts as c (c.file)}
				<div class="mb-4 flex items-center gap-3 card preset-tonal-error p-3">
					<span class="flex-1">
						<code>{c.file}</code> changed on disk while you were editing it.
					</span>
					<button
						type="button"
						class="btn preset-filled btn-sm"
						onclick={() => pack.keepDisk(c.file)}>Use disk version</button
					>
					<button
						type="button"
						class="btn preset-tonal btn-sm"
						onclick={() => pack.keepMine(c.file)}>Keep mine</button
					>
				</div>
			{/each}

			{#if !ready}
				<p class="opacity-70">Loading…</p>
			{:else if view.section === 'manifest'}
				<ManifestEditor />
			{:else if (view.section === 'templates' || view.section === 'classes') && view.file && viewFileExists}
				<CollectionEditor file={view.file} />
			{:else if view.section === 'templates'}
				<CollectionsOverview kind="template" />
			{:else if view.section === 'classes'}
				<CollectionsOverview kind="class" />
			{:else if listKinds.includes(view.section as ListKind)}
				<ListEditor kind={view.section as ListKind} />
			{:else if view.section === 'file' && view.file && viewFileExists}
				<RawFileEditor file={view.file} />
			{:else if view.section === 'issues'}
				<IssuesView />
			{:else}
				<CollectionsOverview kind="template" />
			{/if}
		</main>
	</div>
</div>

<CommandPalette bind:open={palette} />

<Toast.Group {toaster}>
	{#snippet children(toast)}
		<Toast {toast}>
			<Toast.Message>
				<Toast.Title>{toast.title}</Toast.Title>
				<Toast.Description>{toast.description}</Toast.Description>
			</Toast.Message>
			<Toast.CloseTrigger />
		</Toast>
	{/snippet}
</Toast.Group>
