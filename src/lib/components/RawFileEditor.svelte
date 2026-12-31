<script lang="ts">
	import { LOCAL } from '#lib/client/backend.ts';
	import { usePack } from '../client/context';
	import IssueList from './IssueList.svelte';
	import JsonField from './JsonField.svelte';

	interface Props {
		file: string;
	}

	let { file }: Props = $props();
	const pack = usePack();
	const issues = $derived(pack.issues.filter((i) => i.file === file));
	const parseError = $derived(pack.parseErrors.find((e) => e.file === file));
</script>

<div class="flex flex-col gap-2">
	<h2 class="h4">{file}</h2>
	<p class="text-sm opacity-70">
		No form for this file yet. Edit the JSON here{LOCAL
			? ', or in any editor: changes on disk show up at once'
			: ''}.
	</p>
	{#if parseError}
		<div class="card preset-tonal-error p-3 text-sm">
			The file is not valid JSON ({parseError.error}). This shows the last good version.
		</div>
	{/if}
	<JsonField
		value={pack.files[file]}
		rows={30}
		onchange={(v) =>
			pack.apply(
				{ files: { ...pack.files, [file]: v }, changed: [file], removed: [] },
				`raw:${file}`
			)}
	/>
	<IssueList {issues} />
</div>
