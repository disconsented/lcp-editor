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
	import { featureColor, roleColor } from '../client/colors';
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
	{@const head = items[headIndex]}
	<div class="flex flex-col gap-3">
		<section
			class="clipped border-l-4 bg-surface-900 p-3"
			style:border-color={isClass ? roleColor(head.role) : 'var(--color-primary-500)'}
		>
			{#if isClass}
				<ClassHead {file} index={headIndex} />
			{:else}
				<TemplateHead {file} index={headIndex} />
			{/if}
			<IssueList issues={issuesAt(headIndex)} />
			<div class="mt-2 flex justify-end">
				<button type="button" class="btn preset-tonal-error btn-sm" onclick={deleteCollection}>
					Delete {isClass ? 'class' : 'template'}
				</button>
			</div>
		</section>

		<div class="flex flex-wrap items-center gap-1.5">
			<h2 class="section-title mr-2">Features · {features.length}</h2>
			<label class="mr-1 flex items-center gap-1 text-xs text-surface-300">
				<input type="checkbox" class="checkbox" bind:checked={addBase} />
				add as base
			</label>
			{#each npcFeatureTypes as t, n (t)}
				<button
					type="button"
					class="btn px-2 text-xs font-semibold tracking-wider text-white uppercase btn-sm hover:brightness-125"
					style:background-color={featureColor({ type: t })}
					title="Add a {t} (Alt+{n + 1})"
					onclick={() => add(t)}>+ {t}</button
				>
			{/each}
		</div>

		<div class="flex flex-col gap-1.5">
			{#each features as { f, i } (i)}
				{@const open = sel.view.file === file && sel.view.index === i}
				{@const issues = issuesAt(i)}
				{@const color = featureColor(f as Rec)}
				<section
					class="clipped-small border-l-4 {open ? 'bg-surface-900' : 'bg-surface-900/60'}"
					style:border-color={color}
					id="feature-{i}"
					{@attach (el) => {
						if (open) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
					}}
				>
					<header
						class="flex items-center gap-1 py-1 pr-1 pl-2"
						style:background-color={open ? `color-mix(in oklch, ${color} 35%, transparent)` : ''}
					>
						<button
							type="button"
							class="flex min-w-0 flex-1 items-center gap-2 text-left"
							onclick={() =>
								sel.go({ section: sel.view.section, file, index: open ? undefined : i })}
						>
							<span
								class="w-16 shrink-0 text-[0.6rem] font-bold tracking-[0.15em] uppercase"
								style:color={`color-mix(in oklch, ${color}, white 45%)`}>{f.type}</span
							>
							<span class="max-w-[50%] shrink-0 truncate text-sm font-semibold"
								>{f.name || '(no name)'}</span
							>
							{#if f.base}
								<span
									class="bg-surface-200 px-1 text-[0.6rem] font-bold tracking-wider text-surface-950 uppercase"
									>base</span
								>
							{/if}
							{#if issues.length}
								<span
									class="badge {issues.some((x) => x.severity === 'error')
										? 'preset-filled-error-500'
										: 'preset-filled-warning-500'}">{issues.length}</span
								>
							{/if}
							{#if !open && f.effect}
								<span class="min-w-0 truncate text-xs text-surface-300"
									>{f.effect.replace(/<[^>]*>/g, ' ')}</span
								>
							{/if}
						</button>
						<button
							type="button"
							class="btn-icon btn-icon-sm hover:preset-tonal"
							title={f.base ? 'Make optional' : 'Make base'}
							onclick={() => pack.apply(setRecord(pack.files, file, i, { ...f, base: !f.base }))}
							>{f.base ? '◆' : '◇'}</button
						>
						<button
							type="button"
							class="btn-icon btn-icon-sm hover:preset-tonal"
							title="Move up"
							disabled={i <= 0 || i - 1 === headIndex}
							onclick={() => swap(i, i - 1)}>↑</button
						>
						<button
							type="button"
							class="btn-icon btn-icon-sm hover:preset-tonal"
							title="Move down"
							disabled={i >= items.length - 1}
							onclick={() => swap(i, i + 1)}>↓</button
						>
						<button
							type="button"
							class="btn-icon btn-icon-sm hover:preset-tonal"
							title="Duplicate (Ctrl+D)"
							onclick={() => {
								const op = duplicate(pack.files, file, i);
								pack.apply(op);
								sel.follow(op.at, true);
							}}>⧉</button
						>
						{#if others.length}
							<select
								class="select w-28 py-0.5 text-xs"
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
									{@const other = (pack.files[o] as Rec[]).find((x) => x?.role || x?.template)}
									<option value={o}>{other?.name ?? o}</option>
								{/each}
							</select>
						{/if}
						<button
							type="button"
							class="btn-icon btn-icon-sm hover:preset-filled-error-500"
							title="Delete"
							onclick={() => {
								pack.apply(removeRecord(pack.files, file, i));
								if (open) sel.go({ ...sel.view, index: undefined });
							}}>✕</button
						>
					</header>
					{#if open}
						<div class="px-3 pt-2 pb-4">
							<FeatureEditor {file} index={i} />
							<IssueList {issues} />
						</div>
					{/if}
				</section>
			{/each}
		</div>
	</div>
{/if}
