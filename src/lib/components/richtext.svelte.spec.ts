import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { extensions, fromEditorHtml, toEditorHtml } from './richtext';

let editor: Editor | undefined;
afterEach(() => editor?.destroy());

/** Loads stored HTML into the editor and reads it back as stored HTML. */
function roundTrip(stored: string): string {
	editor = new Editor({ extensions: extensions(), content: toEditorHtml(stored) });
	return fromEditorHtml(editor.getHTML());
}

describe('rich text', () => {
	it('keeps the lancer-data markup', () => {
		for (const html of [
			'Deals <b>2</b> <i>heat</i>.',
			'Line one<br>Line two',
			'<code class="horus">GLITCH</code> text',
			'<span class="horus--subtle">hush</span>',
			'<span class="horus--very--subtle">hush</span>',
			'<span class="ra-quiet">quiet</span>',
			'<ul><li>one</li><li>two</li></ul>',
			'<ol><li>one</li></ol>',
			'<u>under</u> <s>struck</s>'
		])
			expect(roundTrip(html)).toBe(html);
	});

	it('turns newlines in plain text into line breaks', () => {
		expect(roundTrip('a\nb')).toBe('a<br>b');
		expect(toEditorHtml('1 < 2 & 3')).toBe('1 &lt; 2 &amp; 3');
	});

	it('stores an empty editor as an empty string', () => {
		expect(roundTrip('')).toBe('');
		expect(fromEditorHtml('<p></p>')).toBe('');
	});

	it('makes Enter a line break outside lists', () => {
		editor = new Editor({ extensions: extensions(), content: 'ab' });
		editor.commands.setTextSelection(2);
		editor.commands.keyboardShortcut('Enter');
		expect(fromEditorHtml(editor.getHTML())).toBe('a<br>b');
	});
});
