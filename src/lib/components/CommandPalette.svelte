<script lang="ts">
	import { Dialog, Portal } from '@skeletonlabs/skeleton-svelte';
	import { jumps } from '../client/catalog';
	import { usePack, useSelection } from '../client/context';

	interface Props {
		open: boolean;
	}

	let { open = $bindable() }: Props = $props();
	const pack = usePack();
	const sel = useSelection();
	let query = $state('');
	let active = $state(0);

	const all = $derived(open ? jumps(pack.files) : []);
	const shown = $derived.by(() => {
		const words = query.toLowerCase().split(/\s+/).filter(Boolean);
		return all
			.filter((j) => words.every((w) => `${j.label} ${j.detail}`.toLowerCase().includes(w)))
			.slice(0, 50);
	});

	function go(i: number) {
		const j = shown[i];
		if (!j) return;
		sel.go(j.view, true);
		open = false;
		query = '';
	}

	function keydown(e: KeyboardEvent) {
		if (e.key === 'ArrowDown') active = Math.min(active + 1, shown.length - 1);
		else if (e.key === 'ArrowUp') active = Math.max(active - 1, 0);
		else if (e.key === 'Enter') go(active);
		else return;
		e.preventDefault();
	}
</script>

<Dialog {open} onOpenChange={(d) => (open = d.open)}>
	<Portal>
		<Dialog.Backdrop class="fixed inset-0 z-40 bg-surface-950/60" />
		<Dialog.Positioner class="fixed inset-0 z-50 flex items-start justify-center pt-24">
			<Dialog.Content class="w-full max-w-xl card bg-surface-100-900 p-3 shadow-xl">
				<Dialog.Title class="sr-only">Go to</Dialog.Title>
				<input
					class="input"
					placeholder="Go to a template, feature, tag…"
					bind:value={query}
					oninput={() => (active = 0)}
					onkeydown={keydown}
					{@attach (el) => el.focus()}
				/>
				<ul class="mt-2 max-h-96 overflow-y-auto">
					{#each shown as j, i (i)}
						<li>
							<button
								type="button"
								class="flex w-full justify-between gap-2 rounded px-2 py-1 text-left {i === active
									? 'preset-tonal-primary'
									: ''}"
								onmouseenter={() => (active = i)}
								onclick={() => go(i)}
							>
								<span class="truncate">{j.label || '(no name)'}</span>
								<span class="truncate text-xs opacity-60">{j.detail}</span>
							</button>
						</li>
					{/each}
				</ul>
			</Dialog.Content>
		</Dialog.Positioner>
	</Portal>
</Dialog>
