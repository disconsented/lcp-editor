<script lang="ts">
	import { usePack, useSelection } from '../client/context';
	import { fileKind } from '../model/files';
	import {
		addFeature,
		duplicate,
		moveFeature,
		removeFile,
		removeRecord,
		setRecord
	} from '../model/ops';
	import { npcFeatureTypes, type NpcFeature, type NpcFeatureType } from '../model/types';
	import ClassHead from './ClassHead.svelte';
	import FeatureEditor from './FeatureEditor.svelte';
	import IssueList from './IssueList.svelte';
	import TemplateHead from './TemplateHead.svelte';

	interface Props {
		file: string;
	}

	let { file }: Props = $props();
	const pack = usePack();
	const sel = useSelection();

	type Rec = Record<string, unknown>;
	const items = $derived((pack.files[file] as Rec[] | undefined) ?? []);
	const isClass = $derived(fileKind(file) === 'npc_class_collection');
	const headIndex = $derived(items.findIndex((x) => x && (isClass ? x.role : x.template)));
	const features = $derived(
		items.map((f, i) => ({ f: f as NpcFeature, i })).filter(({ i }) => i !== headIndex)
	);
	const others = $derived(
		Object.keys(pack.files)
			.filter((f) => f !== file && fileKind(f).endsWith('_collection'))
			.sort()
	);
	const issuesAt = (i: number) =>
		pack.issues.filter(
			(x) => x.file === file && (x.path === `/${i}` || x.path.startsWith(`/${i}/`))
		);

	let addBase = $state(false);

	function add(type: NpcFeatureType) {
		const op = addFeature(pack.files, file, type, addBase);
		pack.apply(op);
		sel.follow(op.at, true);
	}

	function swap(a: number, b: number) {
		const list = [...items];
		[list[a], list[b]] = [list[b], list[a]];
		pack.apply({ files: { ...pack.files, [file]: list }, changed: [file], removed: [] });
		if (sel.view.index === a) sel.go({ ...sel.view, index: b });
	}

	function deleteCollection() {
		pack.apply(removeFile(pack.files, file));
		sel.go({ section: isClass ? 'classes' : 'templates' });
	}
</script>

{#if headIndex === -1}
	<div class="card preset-tonal-error p-4">
		{file} has no {isClass
			? 'class (an element with "role")'
			: 'template (an element with "template": true)'}. Fix the file on disk or use the raw view.
	</div>
{:else}
	<div class="flex flex-col gap-4">
		<section class="card preset-outlined-surface-500 p-4">
			{#if isClass}
				<ClassHead {file} index={headIndex} />
			{:else}
				<TemplateHead {file} index={headIndex} />
			{/if}
			<IssueList issues={issuesAt(headIndex)} />
			<div class="mt-3 flex justify-end">
				<button type="button" class="btn preset-tonal-error btn-sm" onclick={deleteCollection}>
					Delete {isClass ? 'class' : 'template'}
				</button>
			</div>
		</section>

		<div class="flex flex-wrap items-center gap-2">
			<h2 class="mr-2 h5">Features ({features.length})</h2>
			<span class="text-sm opacity-70">Add</span>
			<label class="flex items-center gap-1 text-sm">
				<input type="checkbox" class="checkbox" bind:checked={addBase} />
				base
			</label>
			{#each npcFeatureTypes as t, n (t)}
				<button
					type="button"
					class="btn preset-tonal-primary capitalize btn-sm"
					title="Alt+{n + 1}"
					onclick={() => add(t)}>+ {t}</button
				>
			{/each}
		</div>

		{#each features as { f, i } (i)}
			{@const open = sel.view.file === file && sel.view.index === i}
			{@const issues = issuesAt(i)}
			<section
				class="card preset-outlined-surface-500 {open ? 'border-primary-500' : ''}"
				id="feature-{i}"
				{@attach (el) => {
					if (open) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
				}}
			>
				<header class="flex items-center gap-2 p-2">
					<button
						type="button"
						class="flex min-w-0 flex-1 items-center gap-2 text-left"
						onclick={() => sel.go({ section: sel.view.section, file, index: open ? undefined : i })}
					>
						<span class="badge preset-tonal capitalize">{f.type}</span>
						<span class="max-w-[50%] shrink-0 truncate font-semibold">{f.name || '(no name)'}</span>
						<span class="badge {f.base ? 'preset-filled-primary-500' : 'preset-tonal'}"
							>{f.base ? 'base' : 'optional'}</span
						>
						{#if issues.length}
							<span
								class="badge {issues.some((x) => x.severity === 'error')
									? 'preset-filled-error-500'
									: 'preset-filled-warning-500'}">{issues.length}</span
							>
						{/if}
						{#if !open && f.effect}
							<span class="min-w-0 truncate text-sm opacity-60"
								>{f.effect.replace(/<[^>]*>/g, ' ')}</span
							>
						{/if}
					</button>
					<button
						type="button"
						class="btn px-2 btn-sm"
						title={f.base ? 'Make optional' : 'Make base'}
						onclick={() => pack.apply(setRecord(pack.files, file, i, { ...f, base: !f.base }))}
						>{f.base ? '◆' : '◇'}</button
					>
					<button
						type="button"
						class="btn px-2 btn-sm"
						title="Move up"
						disabled={i <= 0 || i - 1 === headIndex}
						onclick={() => swap(i, i - 1)}>↑</button
					>
					<button
						type="button"
						class="btn px-2 btn-sm"
						title="Move down"
						disabled={i >= items.length - 1}
						onclick={() => swap(i, i + 1)}>↓</button
					>
					<button
						type="button"
						class="btn px-2 btn-sm"
						title="Duplicate (Ctrl+D)"
						onclick={() => {
							const op = duplicate(pack.files, file, i);
							pack.apply(op);
							sel.follow(op.at, true);
						}}>⧉</button
					>
					{#if others.length}
						<select
							class="select-sm select w-28"
							aria-label="Move to"
							value=""
							onchange={(e) => {
								const to = e.currentTarget.value;
								if (!to) return;
								const op = moveFeature(pack.files, file, i, to);
								pack.apply(op);
								sel.follow(op.at);
							}}
						>
							<option value="">Move to…</option>
							{#each others as o (o)}
								{@const head = (pack.files[o] as Rec[]).find((x) => x?.role || x?.template)}
								<option value={o}>{head?.name ?? o}</option>
							{/each}
						</select>
					{/if}
					<button
						type="button"
						class="btn preset-tonal-error px-2 btn-sm"
						title="Delete"
						onclick={() => {
							pack.apply(removeRecord(pack.files, file, i));
							if (open) sel.go({ ...sel.view, index: undefined });
						}}>✕</button
					>
				</header>
				{#if open}
					<div class="border-t border-surface-500/30 p-3">
						<FeatureEditor {file} index={i} />
						<IssueList {issues} />
					</div>
				{/if}
			</section>
		{/each}
	</div>
{/if}
