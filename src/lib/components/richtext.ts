/**
 * Rich text for LCP prose fields. Comp/Con and Foundry render these fields as
 * HTML, so the editor stores HTML in the shape lancer-data uses: `<b>`, `<i>`,
 * `<br>` for line breaks, `<ul>`/`<ol>` lists, and the HORUS styles.
 *
 * HORUS styles, and which program styles them:
 * - `<code class="horus">`: Comp/Con (src/ui/style/typography.css) and Foundry
 *   (src/styles/_overrides.scss).
 * - `<span class="horus--subtle">`: Comp/Con and Foundry.
 * - `<span class="horus--very--subtle">`: Foundry only.
 * - `<span class="ra-quiet">`: Comp/Con only.
 */
import { Extension, Mark, mergeAttributes, type AnyExtension } from '@tiptap/core';
import Bold from '@tiptap/extension-bold';
import Code from '@tiptap/extension-code';
import Italic from '@tiptap/extension-italic';
import StarterKit from '@tiptap/starter-kit';

export interface SpanStyle {
	cls: string;
	label: string;
	title: string;
}

export const SPAN_STYLES: SpanStyle[] = [
	{ cls: 'horus--subtle', label: 'Subtle', title: 'HORUS glitch, subtle (Comp/Con and Foundry)' },
	{
		cls: 'horus--very--subtle',
		label: 'Faint',
		title: 'HORUS glitch, very subtle (Foundry only)'
	},
	{ cls: 'ra-quiet', label: 'RA', title: 'RA quiet text (Comp/Con only)' }
];

/** `<span class="…">`, kept with its class so unknown styles survive an edit. */
const StyledSpan = Mark.create({
	name: 'styledSpan',
	excludes: '',
	addAttributes() {
		return { class: { default: null } };
	},
	parseHTML() {
		return [{ tag: 'span[class]', getAttrs: (el) => ({ class: el.getAttribute('class') }) }];
	},
	renderHTML({ HTMLAttributes }) {
		return ['span', mergeAttributes(HTMLAttributes), 0];
	}
});

/** Enter makes a line break, as lancer-data does, except inside a list. */
const EnterBreak = Extension.create({
	name: 'enterBreak',
	addKeyboardShortcuts() {
		return {
			Enter: ({ editor }) => (editor.isActive('listItem') ? false : editor.commands.setHardBreak())
		};
	}
});

export function extensions(): AnyExtension[] {
	return [
		StarterKit.configure({
			heading: false,
			blockquote: false,
			codeBlock: false,
			horizontalRule: false,
			dropcursor: false,
			gapcursor: false,
			trailingNode: false,
			// The pack store owns undo, so Ctrl+Z reaches it.
			undoRedo: false,
			link: { openOnClick: false },
			bold: false,
			italic: false,
			code: false
		}),
		// lancer-data writes <b> and <i>; keep that spelling.
		Bold.extend({ renderHTML: ({ HTMLAttributes }) => ['b', HTMLAttributes, 0] }),
		Italic.extend({ renderHTML: ({ HTMLAttributes }) => ['i', HTMLAttributes, 0] }),
		// `<code class="horus">` is HORUS text.
		Code.extend({ addAttributes: () => ({ class: { default: null } }) }),
		StyledSpan,
		EnterBreak
	];
}

const HAS_TAG = /<[a-z][^>]*>/i;

/** Plain text with newlines becomes HTML with `<br>`, so the breaks survive. */
export function toEditorHtml(value: string): string {
	if (HAS_TAG.test(value)) return value;
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/\r?\n/g, '<br>');
}

/**
 * Editor HTML to stored HTML: one paragraph is unwrapped, list items lose
 * their inner `<p>`, and an empty document is the empty string.
 */
export function fromEditorHtml(html: string): string {
	let out = html.replace(/<li><p>([\s\S]*?)<\/p><\/li>/g, '<li>$1</li>');
	if (/^<p>(<br>)*<\/p>$/.test(out)) return '';
	const single = /^<p>([\s\S]*)<\/p>$/.exec(out);
	if (single && !single[1].includes('<p>')) out = single[1];
	return out;
}
