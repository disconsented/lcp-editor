<script lang="ts">
	import { collections, otherFiles } from '../client/catalog';
	import { usePack, useSelection } from '../client/context';
	import type { Section } from '../client/selection.svelte';
	import { listFile, listKinds } from '../model/files';
	import { addCollection } from '../model/ops';
	import { listTitles } from './listFields';

	const pack = usePack();
	const sel = useSelection();
	const all = $derived(collections(pack.files));
	const others = $derived(otherFiles(pack.files));
	const issueCount = (file: string) => pack.issues.filter((i) => i.file === file).length;
	const errors = $derived(pack.issues.filter((i) => i.severity === 'error').length);

	function create(kind: 'class' | 'template') {
		const op = addCollection(pack.files, kind, kind === 'class' ? 'New Class' : 'New Template');
		pack.apply(op);
		sel.follow(op.at, true);
	}

	const item = (active: boolean) =>
		`flex w-full items-center gap-2 rounded px-2 py-1 text-left text-sm hover:preset-tonal ${active ? 'preset-tonal-primary' : ''}`;
</script>

<nav class="flex flex-col gap-3 p-2">
	<button
		type="button"
		class={item(sel.view.section === 'manifest')}
		onclick={() => sel.go({ section: 'manifest' })}>Pack settings</button
	>

	{#each [['template', 'templates', 'Templates'], ['class', 'classes', 'Classes']] as const as [kind, section, title] (kind)}
		<div>
			<div class="flex items-center justify-between px-2">
				<span class="text-xs font-semibold uppercase opacity-60">{title}</span>
				<button
					type="button"
					class="btn px-2 btn-sm"
					title="New {kind}"
					onclick={() => create(kind)}>+</button
				>
			</div>
			{#each all.filter((c) => c.kind === kind) as c (c.file)}
				{@const active = sel.view.file === c.file}
				{@const n = issueCount(c.file)}
				<button
					type="button"
					class={item(active && sel.view.index === undefined)}
					onclick={() => sel.go({ section, file: c.file })}
				>
					<span class="flex-1 truncate">{c.name}</span>
					{#if n}<span class="badge preset-filled-warning-500">{n}</span>{/if}
					<span class="text-xs opacity-50">{c.features.length}</span>
				</button>
				{#if active}
					{#each c.features as f (f.index)}
						<button
							type="button"
							class="{item(sel.view.index === f.index)} pl-5"
							onclick={() => sel.go({ section, file: c.file, index: f.index })}
						>
							<span class="w-3 text-xs opacity-60">{f.base ? '◆' : '◇'}</span>
							<span class="flex-1 truncate">{f.name || '(no name)'}</span>
							<span class="text-xs capitalize opacity-50">{f.type}</span>
						</button>
					{/each}
				{/if}
			{/each}
		</div>
	{/each}

	<div>
		<div class="px-2 text-xs font-semibold uppercase opacity-60">Other data</div>
		{#each listKinds as kind (kind)}
			{@const items = pack.files[listFile[kind]]}
			<button
				type="button"
				class={item(sel.view.section === kind)}
				onclick={() => sel.go({ section: kind as Section })}
			>
				<span class="flex-1">{listTitles[kind]}</span>
				<span class="text-xs opacity-50">{Array.isArray(items) ? items.length : 0}</span>
			</button>
		{/each}
	</div>

	{#if others.length}
		<div>
			<div class="px-2 text-xs font-semibold uppercase opacity-60">Files</div>
			{#each others as file (file)}
				<button
					type="button"
					class={item(sel.view.section === 'file' && sel.view.file === file)}
					onclick={() => sel.go({ section: 'file', file })}
				>
					<span class="flex-1 truncate font-mono text-xs">{file}</span>
				</button>
			{/each}
		</div>
	{/if}

	<button
		type="button"
		class={item(sel.view.section === 'issues')}
		onclick={() => sel.go({ section: 'issues' })}
	>
		<span class="flex-1">Issues</span>
		<span class="badge {errors ? 'preset-filled-error-500' : 'preset-tonal'}"
			>{pack.issues.length}</span
		>
	</button>
</nav>
