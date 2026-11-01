<script lang="ts">
	import { usePack, useSelection } from '../client/context';
	import { derivedIdAt, isIdTaken, setId } from '../model/ops';

	interface Props {
		file: string;
		index: number;
	}

	let { file, index }: Props = $props();
	const pack = usePack();
	const sel = useSelection();

	const id = $derived(String((pack.files[file] as Record<string, unknown>[])[index]?.id ?? ''));
	const derivedId = $derived(derivedIdAt(pack.files, file, index));
	const auto = $derived(id === derivedId);
	const clash = $derived((pack.ids.get(id)?.length ?? 0) > 1);
	let editing = $state(false);
	let draft = $state('');
	let error = $state('');

	function start() {
		draft = id;
		error = '';
		editing = true;
	}

	function save(next: string) {
		next = next.trim();
		if (!next || next === id) return void (editing = false);
		if (isIdTaken(pack.files, next, { file, index })) {
			error = `"${next}" is taken`;
			return;
		}
		const op = setId(pack.files, file, index, next);
		pack.apply(op);
		sel.follow(op.at);
		editing = false;
	}
</script>

<div class="flex min-w-0 items-center gap-1 text-xs">
	{#if editing}
		<input
			class="input-sm input font-mono"
			aria-label="ID"
			bind:value={draft}
			onkeydown={(e) => {
				if (e.key === 'Enter') save(draft);
				if (e.key === 'Escape') editing = false;
			}}
			onblur={() => save(draft)}
			{@attach (el) => el.focus()}
		/>
		{#if error}<span class="text-error-500">{error}</span>{/if}
	{:else}
		<code class="truncate opacity-80 {clash ? 'text-error-500' : ''}" title="ID">{id}</code>
		<span
			class="badge {auto ? 'preset-tonal-success' : 'preset-tonal-warning'}"
			title={auto
				? 'This ID follows the name. References follow the ID.'
				: `Set by hand. Derived ID would be ${derivedId}`}>{auto ? 'auto' : 'fixed'}</span
		>
		<button type="button" class="btn px-1 btn-sm" title="Edit ID" onclick={start}>✎</button>
		{#if !auto && derivedId}
			<button
				type="button"
				class="btn px-1 btn-sm"
				title="Use the derived ID {derivedId}"
				onclick={() => save(derivedId)}>↺</button
			>
		{/if}
		<button
			type="button"
			class="btn px-1 btn-sm"
			title="Copy ID"
			onclick={() => navigator.clipboard?.writeText(id)}>⧉</button
		>
	{/if}
</div>
