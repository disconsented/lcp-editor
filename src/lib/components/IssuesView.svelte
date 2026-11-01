<script lang="ts">
	import { usePack, useSelection } from '../client/context';
	import type { Section } from '../client/selection.svelte';
	import { fileKind, listFile, listKinds, MANIFEST } from '../model/files';
	import type { Issue } from '../model/check';
	import IssueList from './IssueList.svelte';

	const pack = usePack();
	const sel = useSelection();
	const byFile = $derived(Object.groupBy(pack.issues, (i) => i.file || '(pack)'));

	function pick(issue: Issue) {
		const index = Number(issue.path.split('/')[1]);
		const kind = fileKind(issue.file);
		const list = listKinds.find((k) => listFile[k] === issue.file);
		if (issue.file === MANIFEST) sel.go({ section: 'manifest' });
		else if (list) sel.go({ section: list as Section, file: issue.file, index });
		else if (kind === 'npc_class_collection')
			sel.go({ section: 'classes', file: issue.file, index });
		else if (kind === 'npc_template_collection')
			sel.go({ section: 'templates', file: issue.file, index });
		else sel.go({ section: 'file', file: issue.file });
	}
</script>

<div class="flex flex-col gap-4">
	<h2 class="h4">Issues ({pack.issues.length})</h2>
	{#each pack.parseErrors as e (e.file)}
		<div class="card preset-tonal-error p-3 text-sm">
			<code>{e.file}</code> is not valid JSON: {e.error}
		</div>
	{/each}
	{#each Object.entries(byFile) as [file, issues] (file)}
		<section>
			<h3 class="h6 font-mono">{file}</h3>
			<IssueList issues={issues ?? []} full onpick={pick} />
		</section>
	{:else}
		{#if !pack.parseErrors.length}<p class="opacity-70">No issues.</p>{/if}
	{/each}
</div>
