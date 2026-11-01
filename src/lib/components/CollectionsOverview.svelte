<script lang="ts">
	import { collections } from '../client/catalog';
	import { usePack, useSelection } from '../client/context';
	import { addCollection } from '../model/ops';

	interface Props {
		kind: 'class' | 'template';
	}

	let { kind }: Props = $props();
	const pack = usePack();
	const sel = useSelection();
	const list = $derived(collections(pack.files).filter((c) => c.kind === kind));
	const section = $derived(kind === 'class' ? 'classes' : 'templates');
	let name = $state('');

	function create(e: SubmitEvent) {
		e.preventDefault();
		const op = addCollection(pack.files, kind, name.trim() || `New ${kind}`);
		pack.apply(op);
		name = '';
		sel.follow(op.at, true);
	}
</script>

<div class="flex flex-col gap-4">
	<h2 class="h4 capitalize">{kind === 'class' ? 'Classes' : 'Templates'}</h2>
	<form class="flex max-w-lg gap-2" onsubmit={create}>
		<input class="input" placeholder="Name of a new {kind}" bind:value={name} />
		<button class="btn preset-filled-primary-500" type="submit">Create</button>
	</form>
	<div class="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
		{#each list as c (c.file)}
			<button
				type="button"
				class="card preset-outlined-surface-500 p-3 text-left hover:preset-tonal"
				onclick={() => sel.go({ section, file: c.file })}
			>
				<div class="font-semibold">{c.name}</div>
				<code class="text-xs opacity-60">{c.file}</code>
				<div class="text-sm opacity-80">
					{c.features.filter((f) => f.base).length} base, {c.features.filter((f) => !f.base).length}
					optional
				</div>
			</button>
		{:else}
			<p class="opacity-70">No {kind === 'class' ? 'classes' : 'templates'} yet.</p>
		{/each}
	</div>
</div>
