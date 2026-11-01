<script lang="ts">
	import { Editor } from '@tiptap/core';
	import { untrack } from 'svelte';
	import { extensions, fromEditorHtml, SPAN_STYLES, toEditorHtml } from './richtext';

	interface Props {
		value: unknown;
		onchange: (value: string) => void;
		label?: string;
		/** Minimum height in text lines. */
		lines?: number;
	}

	let { value, onchange, label, lines = 3 }: Props = $props();

	const text = $derived(typeof value === 'string' ? value : '');
	let editor: Editor | undefined = $state();
	/** Bumps on each editor transaction, so the toolbar shows the active marks. */
	let tick = $state(0);
	let source = $state(false);
	/** The last value this editor wrote; a different value came from outside. */
	let written: string | undefined;

	// Untracked: the attachment must not rebuild the editor when the value changes.
	const mount = (el: HTMLElement) => untrack(() => create(el));

	function create(el: HTMLElement) {
		editor = new Editor({
			element: el,
			extensions: extensions(),
			content: toEditorHtml(text),
			editorProps: { attributes: { class: 'rich-body', 'aria-label': label ?? 'Text' } },
			onTransaction: () => tick++,
			onUpdate: ({ editor: e }) => {
				written = fromEditorHtml(e.getHTML());
				onchange(written);
			}
		});
		return () => {
			editor?.destroy();
			editor = undefined;
		};
	}

	// Follow outside changes (undo, disk edits) without moving the cursor on own edits.
	$effect(() => {
		const next = text;
		if (!editor || next === written) return;
		written = next;
		editor.commands.setContent(toEditorHtml(next), { emitUpdate: false });
	});

	const active = (name: string, attrs?: Record<string, unknown>) => {
		void tick;
		return !!editor?.isActive(name, attrs);
	};

	type Tool = { label: string; title: string; on: () => boolean; run: () => void; cls?: string };
	const chain = () => editor!.chain().focus();
	const tools: Tool[][] = [
		[
			{
				label: 'B',
				title: 'Bold (Ctrl+B)',
				cls: 'font-bold',
				on: () => active('bold'),
				run: () => chain().toggleBold().run()
			},
			{
				label: 'I',
				title: 'Italic (Ctrl+I)',
				cls: 'italic',
				on: () => active('italic'),
				run: () => chain().toggleItalic().run()
			},
			{
				label: 'U',
				title: 'Underline (Ctrl+U)',
				cls: 'underline',
				on: () => active('underline'),
				run: () => chain().toggleUnderline().run()
			},
			{
				label: 'S',
				title: 'Strikethrough (Ctrl+Shift+S)',
				cls: 'line-through',
				on: () => active('strike'),
				run: () => chain().toggleStrike().run()
			}
		],
		[
			{
				label: '• List',
				title: 'Bullet list (Ctrl+Shift+8)',
				on: () => active('bulletList'),
				run: () => chain().toggleBulletList().run()
			},
			{
				label: '1. List',
				title: 'Numbered list (Ctrl+Shift+7)',
				on: () => active('orderedList'),
				run: () => chain().toggleOrderedList().run()
			}
		],
		[
			{
				label: 'HORUS',
				title: 'HORUS text (Comp/Con and Foundry)',
				cls: 'horus-btn',
				on: () => active('code', { class: 'horus' }),
				run: () =>
					active('code', { class: 'horus' })
						? chain().unsetMark('code').run()
						: chain().setMark('code', { class: 'horus' }).run()
			},
			...SPAN_STYLES.map((s) => ({
				label: s.label,
				title: s.title,
				cls: s.cls,
				on: () => active('styledSpan', { class: s.cls }),
				run: () => chain().toggleMark('styledSpan', { class: s.cls }).run()
			}))
		],
		[
			{
				label: 'Clear',
				title: 'Remove formatting',
				on: () => false,
				run: () => chain().unsetAllMarks().run()
			}
		]
	];
</script>

<div class="field">
	{#if label}<span>{label}</span>{/if}
	<div class="rich input p-0" style:--rich-lines={lines}>
		<div
			class="flex flex-wrap items-center gap-0.5 border-b border-surface-500/30 px-1 py-0.5"
			role="toolbar"
			aria-label="{label ?? 'Text'} formatting"
		>
			{#each tools as group, g (g)}
				{#if g > 0}<span class="mx-1 h-4 w-px bg-surface-500/40"></span>{/if}
				{#each group as t (t.label)}
					<button
						type="button"
						class="btn px-1.5 py-0.5 text-xs {t.cls ?? ''} {t.on()
							? 'preset-filled-primary-500'
							: 'hover:preset-tonal'}"
						title={t.title}
						aria-pressed={t.on()}
						disabled={source}
						onmousedown={(e) => e.preventDefault()}
						onclick={t.run}>{t.label}</button
					>
				{/each}
			{/each}
			<span class="flex-1"></span>
			<button
				type="button"
				class="btn px-1.5 py-0.5 font-mono text-xs {source
					? 'preset-filled-primary-500'
					: 'hover:preset-tonal'}"
				title="Edit the HTML"
				aria-pressed={source}
				onclick={() => (source = !source)}>&lt;/&gt;</button
			>
		</div>
		<div class:hidden={source} {@attach mount}></div>
		{#if source}
			<textarea
				class="block w-full resize-y bg-transparent px-3 py-2 font-mono text-xs outline-none"
				rows={lines + 1}
				aria-label="{label ?? 'Text'} HTML"
				value={text}
				oninput={(e) => onchange(e.currentTarget.value)}></textarea>
		{/if}
	</div>
</div>
