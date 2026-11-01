<script lang="ts">
	import { usePack, useSelection } from '../client/context';
	import { listFile, type ListKind } from '../model/files';
	import { addListItem, duplicate, removeRecord, setName, setRecord } from '../model/ops';
	import IdField from './IdField.svelte';
	import IssueList from './IssueList.svelte';
	import RichText from './RichText.svelte';
	import { listFields, listTitles } from './listFields';

	interface Props {
		kind: ListKind;
	}

	let { kind }: Props = $props();
	const pack = usePack();
	const sel = useSelection();
	type Rec = Record<string, unknown>;

	const file = $derived(listFile[kind]);
	const items = $derived((pack.files[file] as Rec[] | undefined) ?? []);
	const fields = $derived(listFields[kind]);
	const key = (i: number, k: string) => `${file}:${i}:${k}`;

	function update(i: number, changes: Rec, k?: string) {
		const next: Rec = { ...items[i], ...changes };
		for (const [n, v] of Object.entries(changes)) if (v === undefined || v === '') delete next[n];
		pack.apply(setRecord(pack.files, file, i, next), k);
	}

	function add() {
		const op = addListItem(pack.files, kind);
		pack.apply(op);
		sel.go({ section: kind, file, index: op.at!.index }, true);
	}

	type Result = { min: number; max: number; title: string; result: string };
	const results = (i: number) => (items[i].results as Result[] | undefined) ?? [];
	const issuesAt = (i: number) =>
		pack.issues.filter(
			(x) => x.file === file && (x.path === `/${i}` || x.path.startsWith(`/${i}/`))
		);

	let focusEl: HTMLInputElement | undefined = $state();
	$effect(() => {
		if (sel.focusTick && sel.view.section === kind) {
			focusEl?.focus();
			focusEl?.select();
		}
	});
</script>

<div class="flex flex-col gap-3">
	<div class="flex items-center gap-2">
		<h2 class="h4">{listTitles[kind]} ({items.length})</h2>
		<button type="button" class="btn preset-filled-primary-500 btn-sm" onclick={add}>+ Add</button>
		<span class="text-sm opacity-60">{file}</span>
	</div>
	{#each items as item, i (i)}
		{@const open = sel.view.section === kind && sel.view.index === i}
		{@const issues = issuesAt(i)}
		<section class="card preset-outlined-surface-500 {open ? 'border-primary-500' : ''}">
			<header class="flex items-center gap-2 p-2">
				<button
					type="button"
					class="flex min-w-0 flex-1 items-center gap-2 text-left"
					onclick={() => sel.go({ section: kind, file, index: open ? undefined : i })}
				>
					<span class="truncate font-semibold">{item.name || '(no name)'}</span>
					<code class="truncate text-xs opacity-60">{item.id}</code>
					{#if issues.length}
						<span class="badge preset-filled-warning-500">{issues.length}</span>
					{/if}
					{#if !open}
						<span class="truncate text-sm opacity-60">{item.description ?? item.effects ?? ''}</span
						>
					{/if}
				</button>
				<button
					type="button"
					class="btn px-2 btn-sm"
					title="Duplicate"
					onclick={() => {
						const op = duplicate(pack.files, file, i);
						pack.apply(op);
						sel.go({ section: kind, file, index: op.at!.index }, true);
					}}>⧉</button
				>
				<button
					type="button"
					class="btn preset-tonal-error px-2 btn-sm"
					title="Delete"
					onclick={() => pack.apply(removeRecord(pack.files, file, i))}>✕</button
				>
			</header>
			{#if open}
				<div class="grid gap-3 border-t border-surface-500/30 p-3 md:grid-cols-2">
					<label class="field md:col-span-2">
						<span>Name</span>
						{#if open}
							<input
								class="input"
								value={String(item.name ?? '')}
								bind:this={focusEl}
								oninput={(e) => {
									const op = setName(pack.files, file, i, e.currentTarget.value);
									pack.apply(op, key(i, 'name'));
								}}
							/>
						{/if}
					</label>
					<div class="md:col-span-2"><IdField {file} index={i} /></div>
					{#each fields as f (f.key)}
						{#if f.kind === 'textarea'}
							<div class={f.wide ? 'md:col-span-2' : ''}>
								<RichText
									label={f.label}
									lines={f.wide ? 3 : 2}
									value={item[f.key]}
									onchange={(v) => update(i, { [f.key]: v }, key(i, f.key))}
								/>
							</div>
						{:else}
							<label class="field {f.wide ? 'md:col-span-2' : ''}">
								<span>{f.label}</span>
								{#if f.kind === 'select'}
									<select
										class="select"
										value={String(item[f.key] ?? '')}
										onchange={(e) => update(i, { [f.key]: e.currentTarget.value })}
									>
										{#each f.options ?? [] as o (o)}<option value={o}>{o || 'Any'}</option>{/each}
									</select>
								{:else if f.kind === 'checkbox'}
									<input
										type="checkbox"
										class="checkbox"
										checked={!!item[f.key]}
										onchange={(e) => update(i, { [f.key]: e.currentTarget.checked || undefined })}
									/>
								{:else if f.kind === 'number'}
									<input
										class="input"
										type="number"
										value={item[f.key] ?? ''}
										oninput={(e) =>
											update(
												i,
												{
													[f.key]:
														e.currentTarget.value === '' ? undefined : Number(e.currentTarget.value)
												},
												key(i, f.key)
											)}
									/>
								{:else if f.kind === 'results'}
									<div class="flex flex-col gap-1">
										{#each results(i) as r, j (j)}
											<div class="grid grid-cols-[4rem_4rem_10rem_1fr_auto] gap-1">
												{#each ['min', 'max'] as const as k (k)}
													<input
														class="input"
														type="number"
														aria-label={k}
														value={r[k]}
														oninput={(e) =>
															update(
																i,
																{
																	results: results(i).map((x, n) =>
																		n === j ? { ...x, [k]: Number(e.currentTarget.value) } : x
																	)
																},
																key(i, `r${j}${k}`)
															)}
													/>
												{/each}
												{#each ['title', 'result'] as const as k (k)}
													<input
														class="input"
														aria-label={k}
														placeholder={k}
														value={r[k] ?? ''}
														oninput={(e) =>
															update(
																i,
																{
																	results: results(i).map((x, n) =>
																		n === j ? { ...x, [k]: e.currentTarget.value } : x
																	)
																},
																key(i, `r${j}${k}`)
															)}
													/>
												{/each}
												<button
													type="button"
													class="btn-icon preset-tonal btn-icon-sm"
													aria-label="Remove result"
													onclick={() =>
														update(i, { results: results(i).filter((_, n) => n !== j) })}>✕</button
												>
											</div>
										{/each}
										<button
											type="button"
											class="btn self-start preset-tonal btn-sm"
											onclick={() => {
												const last = results(i).at(-1);
												const min = last ? last.max + 1 : 1;
												update(i, {
													results: [...results(i), { min, max: min, title: '', result: '' }]
												});
											}}>+ Result</button
										>
									</div>
								{/if}
							</label>
						{/if}
					{/each}
					<div class="md:col-span-2"><IssueList {issues} /></div>
				</div>
			{/if}
		</section>
	{/each}
</div>
