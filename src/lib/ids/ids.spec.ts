import { describe, expect, it } from 'vitest';
import { collectIds, deriveId, renameId, slugify, uniqueId } from './ids';

describe('slugify', () => {
	it('makes IDs from names', () => {
		expect(slugify('Phase-Shift Generator')).toBe('phase_shift_generator');
		expect(slugify('  Ünstable NHP!! ')).toBe('unstable_nhp');
		expect(slugify("Störtebeker's Wake")).toBe('stortebeker_s_wake');
	});
});

describe('deriveId', () => {
	it('uses the type prefix, pack prefix and parent', () => {
		expect(deriveId('npc_template', 'Horror', { prefix: 'dg' })).toBe('npct_dg_horror');
		expect(deriveId('npc_feature', 'Disruptor Whip', { prefix: 'dg', parent: 'Horror' })).toBe(
			'npcf_dg_horror_disruptor_whip'
		);
		expect(deriveId('tag', 'Marked')).toBe('tg_marked');
		expect(deriveId('environment', 'Choking Dust', { prefix: 'dustgrave-' })).toBe(
			'env_dustgrave_choking_dust'
		);
		expect(deriveId('sitrep', '')).toBe('sitrep_new');
	});
});

describe('uniqueId', () => {
	it('counts up until free', () => {
		const taken = new Set(['a', 'a_2']);
		expect(uniqueId('a', (x) => taken.has(x))).toBe('a_3');
		expect(uniqueId('b', (x) => taken.has(x))).toBe('b');
	});
});

describe('collectIds', () => {
	it('finds duplicate IDs across files', () => {
		const ids = collectIds({
			'tags.json': [{ id: 'x' }],
			'npct_a.json': [{ id: 'a' }, { id: 'x' }]
		});
		expect(ids.get('x')).toEqual([
			{ file: 'tags.json', path: '/0' },
			{ file: 'npct_a.json', path: '/1' }
		]);
	});
});

describe('renameId', () => {
	const files = {
		'tags.json': [{ id: 'tg_old', name: 'tg_old', description: 'see tg_old' }],
		'npct_a.json': [
			{ id: 'npct_a', template: true, name: 'A', description: '', prohibitTemplates: ['npct_b'] },
			{ id: 'f', name: 'F', type: 'trait', tags: [{ id: 'tg_old', val: 1 }], effect: 'tg_old' }
		],
		'npct_b.json': [{ id: 'npct_b', template: true, name: 'B', description: '' }]
	};

	it('changes the record and its references, not prose', () => {
		const r = renameId(files, 'tg_old', 'tg_new');
		expect(r.files['tags.json']).toEqual([
			{ id: 'tg_new', name: 'tg_old', description: 'see tg_old' }
		]);
		expect((r.files['npct_a.json'] as { tags?: unknown; effect?: string }[])[1]).toMatchObject({
			tags: [{ id: 'tg_new', val: 1 }],
			effect: 'tg_old'
		});
		expect(r.count).toBe(2);
	});

	it('moves a collection file when its head ID changes', () => {
		const r = renameId(files, 'npct_b', 'npct_c');
		expect(r.moved).toEqual({ 'npct_b.json': 'npct_c.json' });
		expect(Object.keys(r.files)).toContain('npct_c.json');
		expect(Object.keys(r.files)).not.toContain('npct_b.json');
		expect(
			(r.files['npct_a.json'] as { prohibitTemplates?: string[] }[])[0].prohibitTemplates
		).toEqual(['npct_c']);
	});

	it('leaves custom file names alone', () => {
		const r = renameId(
			{ 'npct_custom.json': [{ id: 'npct_x', template: true }] },
			'npct_x',
			'npct_y'
		);
		expect(r.moved).toEqual({});
	});

	it('returns the same objects when nothing matches', () => {
		const r = renameId(files, 'nope', 'other');
		expect(r.files['tags.json']).toBe(files['tags.json']);
		expect(r.count).toBe(0);
	});
});
