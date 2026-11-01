import { describe, expect, it } from 'vitest';
import { validateFile } from '../schema/validate';
import {
	addCollection,
	addFeature,
	addListItem,
	duplicate,
	moveFeature,
	setId,
	setName
} from './ops';
import type { PackFiles } from './types';

type Rec = Record<string, unknown>;
const manifest = { name: 'P', author: 'A', description: '', version: '1', item_prefix: 'tp' };
const ids = (files: PackFiles, file: string) => (files[file] as Rec[]).map((x) => x.id);

function packWithTemplate() {
	let files: PackFiles = { 'lcp_manifest.json': manifest };
	files = addCollection(files, 'template', 'Horror').files;
	files = addFeature(files, 'npct_tp_horror.json', 'weapon', false, 'Whip').files;
	return files;
}

describe('addCollection and addFeature', () => {
	it('derive every ID from names and produce valid files', () => {
		const files = packWithTemplate();
		expect(ids(files, 'npct_tp_horror.json')).toEqual(['npct_tp_horror', 'npcf_tp_horror_whip']);
		expect(validateFile('npct_tp_horror.json', files['npct_tp_horror.json'])).toEqual([]);
	});

	it('makes valid classes', () => {
		const r = addCollection({ 'lcp_manifest.json': manifest }, 'class', 'Brute');
		expect(r.at).toEqual({ file: 'npcc_tp_brute.json', index: 0 });
		expect(validateFile(r.at!.file, r.files[r.at!.file])).toEqual([]);
	});

	it('avoids collisions', () => {
		let files = packWithTemplate();
		files = addFeature(files, 'npct_tp_horror.json', 'trait', true, 'Whip').files;
		expect(ids(files, 'npct_tp_horror.json')[2]).toBe('npcf_tp_horror_whip_2');
	});

	it('makes valid features of every type', () => {
		let files = packWithTemplate();
		for (const type of ['trait', 'system', 'reaction', 'tech', 'weapon'] as const) {
			files = addFeature(files, 'npct_tp_horror.json', type, true, type).files;
		}
		const issues = validateFile('npct_tp_horror.json', files['npct_tp_horror.json']);
		// A new reaction has an empty trigger, which is valid but not useful.
		expect(issues).toEqual([]);
	});
});

describe('setName', () => {
	it('moves a following ID, its file and its following features', () => {
		const r = setName(packWithTemplate(), 'npct_tp_horror.json', 0, 'Terror');
		expect(r.at).toEqual({ file: 'npct_tp_terror.json', index: 0 });
		expect(ids(r.files, 'npct_tp_terror.json')).toEqual(['npct_tp_terror', 'npcf_tp_terror_whip']);
		expect(r.removed).toEqual(['npct_tp_horror.json']);
		expect(r.changed).toEqual(['npct_tp_terror.json']);
	});

	it('keeps an ID that was set by hand', () => {
		let files = packWithTemplate();
		files = setId(files, 'npct_tp_horror.json', 1, 'custom_whip').files;
		files = setName(files, 'npct_tp_horror.json', 1, 'Lash').files;
		expect(ids(files, 'npct_tp_horror.json')[1]).toBe('custom_whip');
	});

	it('updates references when a tag ID follows its name', () => {
		let files = packWithTemplate();
		files = addListItem(files, 'tags', 'Marked').files;
		const whip = (files['npct_tp_horror.json'] as Rec[])[1];
		files = {
			...files,
			'npct_tp_horror.json': [
				(files['npct_tp_horror.json'] as Rec[])[0],
				{ ...whip, tags: [{ id: 'tg_tp_marked' }] }
			]
		};
		const r = setName(files, 'tags.json', 0, 'Tagged');
		expect((r.files['npct_tp_horror.json'] as Rec[])[1].tags).toEqual([{ id: 'tg_tp_tagged' }]);
		expect(r.changed.sort()).toEqual(['npct_tp_horror.json', 'tags.json']);
	});
});

describe('duplicate', () => {
	it('places a copy after the original with a fresh ID', () => {
		const r = duplicate(packWithTemplate(), 'npct_tp_horror.json', 1);
		expect(ids(r.files, 'npct_tp_horror.json')).toEqual([
			'npct_tp_horror',
			'npcf_tp_horror_whip',
			'npcf_tp_horror_whip_copy'
		]);
		expect(r.at).toEqual({ file: 'npct_tp_horror.json', index: 2 });
	});
});

describe('moveFeature', () => {
	it('derives a following ID again under the new parent', () => {
		let files = packWithTemplate();
		files = addCollection(files, 'template', 'Grunt').files;
		const r = moveFeature(files, 'npct_tp_horror.json', 1, 'npct_tp_grunt.json');
		expect(ids(r.files, 'npct_tp_grunt.json')).toEqual(['npct_tp_grunt', 'npcf_tp_grunt_whip']);
		expect(ids(r.files, 'npct_tp_horror.json')).toEqual(['npct_tp_horror']);
	});
});
