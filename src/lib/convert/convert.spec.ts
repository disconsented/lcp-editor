import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { jsonEqual } from '../model/json';
import type { PackFiles } from '../model/types';
import { loadFixture } from '../testing/fixtures';
import { validateFile } from '../schema/validate';
import { detectNpcFormat, v2ToV3, v3ToV2 } from './convert';

const validateAll = (pack: PackFiles) =>
	Object.entries(pack).flatMap(([file, data]) => validateFile(file, data));

describe('detectNpcFormat', () => {
	it('tells the layouts apart', () => {
		expect(detectNpcFormat(loadFixture('v2-classic'))).toBe('v2');
		expect(detectNpcFormat(loadFixture('v3'))).toBe('v3');
		expect(detectNpcFormat({ 'tags.json': [] })).toBe('none');
		expect(detectNpcFormat({ 'npc_features.json': [], 'npct_a.json': [] })).toBe('mixed');
	});
});

describe('v2ToV3', () => {
	const { files, warnings } = v2ToV3(loadFixture('v2-classic'));

	it('writes one collection per class and template', () => {
		expect(Object.keys(files).sort()).toEqual([
			'lcp_manifest.json',
			'npcc_ctp_npcc_brute.json',
			'npct_ctp_npct_grunt.json'
		]);
	});

	it('produces valid V3 files', () => {
		expect(validateAll(files)).toEqual([]);
	});

	it('marks the manifest as V3', () => {
		expect((files['lcp_manifest.json'] as { v3: boolean }).v3).toBe(true);
	});

	it('converts the head records', () => {
		const [grunt] = files['npct_ctp_npct_grunt.json'] as Record<string, unknown>[];
		expect(grunt).toEqual({
			id: 'ctp_npct_grunt',
			template: true,
			name: 'Grunt',
			description: 'One hit point.'
		});
		expect(Object.keys(grunt).slice(0, 2)).toEqual(['id', 'template']);
	});

	it('converts features: type, base, damage, bonuses', () => {
		const [, smash, tough, shove] = files['npcc_ctp_npcc_brute.json'] as Record<string, unknown>[];
		expect(smash).toMatchObject({
			id: 'ctp_npcf_brute_smash',
			base: true,
			type: 'weapon',
			damage: [{ type: 'Kinetic', val: [4, 6, 8] }]
		});
		expect(smash).not.toHaveProperty('origin');
		expect(tough).toMatchObject({ type: 'trait', bonuses: [{ id: 'hp', val: 5 }] });
		expect(tough).not.toHaveProperty('bonus');
		expect(shove).toMatchObject({ base: false, type: 'reaction' });
		const [, fragile] = files['npct_ctp_npct_grunt.json'] as Record<string, unknown>[];
		expect(fragile).toMatchObject({
			bonuses: [{ id: 'hp', val: 1, overwrite: true, replace: true }]
		});
	});

	it('keeps tg_recharge as a tag, as Comp/Con v3 reads it from tags', () => {
		const [, , , shove] = files['npcc_ctp_npcc_brute.json'] as Record<string, unknown>[];
		expect(shove.tags).toEqual([{ id: 'tg_recharge', val: 5 }]);
	});

	it('keeps the order of the feature files', () => {
		const ids = (files['npcc_ctp_npcc_brute.json'] as { id: string }[]).map((x) => x.id);
		expect(ids).toEqual([
			'ctp_npcc_brute',
			'ctp_npcf_brute_smash',
			'ctp_npcf_brute_tough',
			'ctp_npcf_brute_shove'
		]);
	});

	it('warns about the dropped power value', () => {
		expect(warnings).toContainEqual({
			id: 'ctp_npcc_brute',
			message: '"power" (100) is not used by V3 and was dropped'
		});
	});

	it('keeps features with no owner in npc_features.json and warns', () => {
		const result = v2ToV3({
			'npc_features.json': [{ id: 'f', name: 'F', type: 'System', origin: { type: '', name: '' } }]
		});
		expect(result.files['npc_features.json']).toEqual([
			{ id: 'f', name: 'F', base: false, type: 'system' }
		]);
		expect(result.warnings).toEqual([
			{ id: 'f', message: 'has no class or template; kept in npc_features.json' }
		]);
	});

	it('warns about listed features that do not exist', () => {
		const result = v2ToV3({
			'npc_templates.json': [
				{ id: 't', name: 'T', description: '', base_features: ['gone'], optional_features: [] }
			]
		});
		expect(result.warnings).toContainEqual({ id: 'gone', message: 'listed by t but not defined' });
	});

	it('resolves Dustgrave string origins', () => {
		const result = v2ToV3(loadFixture('dustgrave'));
		expect(result.files['npc_features.json']).toBeUndefined();
		const horror = result.files['npct_horror.json'] as { id: string; base?: boolean }[];
		expect(horror[0].id).toBe('npct_horror');
		expect(horror.filter((f) => f.base).map((f) => f.id)).toEqual(['npcf_mutations_horror']);
		expect(horror).toHaveLength(11);
	});

	it('leaves other files alone', () => {
		const dustgrave = loadFixture('dustgrave');
		expect(v2ToV3(dustgrave).files['environments.json']).toEqual(dustgrave['environments.json']);
	});
});

describe('v3ToV2', () => {
	const { files, warnings } = v3ToV2(loadFixture('v3'));

	it('writes the V2 library files', () => {
		expect(Object.keys(files).sort()).toEqual([
			'lcp_manifest.json',
			'npc_classes.json',
			'npc_features.json',
			'npc_templates.json',
			'tags.json'
		]);
		expect(files['lcp_manifest.json']).not.toHaveProperty('v3');
	});

	it('builds the feature ID lists from base flags', () => {
		const [veteran] = files['npc_templates.json'] as Record<string, unknown>[];
		expect(veteran.base_features).toEqual(['vtp_npcf_veteran_steady']);
		expect(veteran.optional_features).toEqual(['vtp_npcf_veteran_sidearm']);
		expect(veteran).not.toHaveProperty('template');
	});

	it('writes V2 feature shapes', () => {
		const sidearm = (files['npc_features.json'] as Record<string, unknown>[]).find(
			(f) => f.id === 'vtp_npcf_veteran_sidearm'
		);
		expect(sidearm).toMatchObject({
			type: 'Weapon',
			origin: { type: 'Template', name: 'Veteran', base: false },
			damage: [{ type: 'Kinetic', damage: [2, 3, 4] }],
			bonus: { hp: 2 }
		});
	});

	it('reports what V2 ignores', () => {
		expect(warnings).toContainEqual({
			id: 'vtp_npct_veteran',
			message: 'V2 ignores prohibitTemplates, optionalMin, optionalMax'
		});
		expect(warnings).toContainEqual({ id: 'vtp_npcc_sniper', message: 'V2 ignores info.terse' });
		expect(warnings).toContainEqual({
			id: 'vtp_npcf_veteran_steady',
			message: 'V2 ignores active_effects'
		});
	});

	it('keeps bonuses that have no V2 form', () => {
		const result = v3ToV2({
			'npct_t.json': [
				{ id: 'npct_t', template: true, name: 'T', description: '' },
				{ id: 'f', name: 'F', type: 'trait', bonuses: [{ id: 'grapple', val: 1, accuracy: 1 }] }
			]
		});
		const [f] = result.files['npc_features.json'] as Record<string, unknown>[];
		expect(f.bonuses).toEqual([{ id: 'grapple', val: 1, accuracy: 1 }]);
		expect(result.warnings).toContainEqual({
			id: 'f',
			message: 'bonuses have no V2 form; kept as a V3 array'
		});
	});
});

// Property tests. Generated packs name each collection after its head ID, the
// way v2ToV3 does, so file names survive a round trip.
const word = fc.stringMatching(/^[a-z]{1,8}$/);
const tier = fc.oneof(fc.integer({ min: -5, max: 20 }), fc.tuple(fc.nat(9), fc.nat(9), fc.nat(9)));
const bonus = fc.oneof(
	fc.record({ id: fc.constantFrom('hp', 'armor', 'speed', 'tech_attack'), val: fc.nat(5) }),
	fc.record({
		id: fc.constantFrom('hp', 'edef'),
		val: fc.nat(5),
		overwrite: fc.constant(true),
		replace: fc.constant(true)
	}),
	fc.record({
		id: fc.constantFrom('add_weapon_type', 'grapple'),
		val: fc.nat(5),
		accuracy: fc.nat(2)
	})
);
const feature = (id: string) =>
	fc
		.record(
			{
				name: word,
				base: fc.boolean(),
				type: fc.constantFrom('trait', 'system', 'reaction', 'tech', 'weapon'),
				effect: word,
				tags: fc.array(fc.record({ id: word.map((w) => `tg_${w}`), val: fc.nat(5) }), {
					maxLength: 2
				}),
				bonuses: fc.array(bonus, { minLength: 1, maxLength: 2 }),
				active_effects: fc.array(fc.record({ name: word, detail: word }), { maxLength: 1 })
			},
			{ requiredKeys: ['name', 'base', 'type'] }
		)
		.chain((f) => {
			if (f.type === 'reaction') return fc.constant({ ...f, trigger: 'x' });
			if (f.type !== 'weapon') return fc.constant(f);
			return fc
				.record({
					weapon_type: fc.constant('Main Rifle'),
					attacks: tier,
					damage: fc.array(fc.record({ type: fc.constant('Kinetic'), val: tier }), {
						minLength: 1,
						maxLength: 2
					}),
					range: fc.constant([{ type: 'Range', val: 5 }])
				})
				.map((w) => ({ ...f, ...w }));
		})
		.map((f) => ({ id, ...f }));

const collection = (kind: 'class' | 'template', i: number) => {
	const id = kind === 'class' ? `npcc_c${i}` : `npct_t${i}`;
	const head =
		kind === 'class'
			? fc.record({
					id: fc.constant(id),
					name: word,
					role: fc.constantFrom('striker', 'support'),
					info: fc.constant({ flavor: '', tactics: '' }),
					stats: fc.record({ hp: tier, armor: tier })
				})
			: fc.record(
					{
						id: fc.constant(id),
						template: fc.constant(true as const),
						name: word,
						description: word,
						caveat: word
					},
					{ requiredKeys: ['id', 'template', 'name', 'description'] }
				);
	return fc
		.tuple(head, fc.integer({ min: 0, max: 3 }))
		.chain(([h, n]) =>
			fc
				.tuple(...Array.from({ length: n }, (_, j) => feature(`npcf_${id}_${j}`)))
				.map((fs) => [h, ...fs] as unknown[])
		)
		.map((items) => [`${id}.json`, items] as const);
};

const v3Pack = fc
	.tuple(fc.integer({ min: 0, max: 2 }), fc.integer({ min: 0, max: 2 }))
	.chain(([c, t]) =>
		fc.tuple(
			...Array.from({ length: c }, (_, i) => collection('class', i)),
			...Array.from({ length: t }, (_, i) => collection('template', i))
		)
	)
	.map((entries) => ({
		'lcp_manifest.json': { name: 'P', author: 'A', description: '', version: '1', v3: true },
		...Object.fromEntries(entries)
	}));

describe('round trips', () => {
	it('generated V3 packs are valid', () => {
		fc.assert(
			fc.property(v3Pack, (pack) => {
				expect(validateAll(pack)).toEqual([]);
			})
		);
	});

	it('V3 → V2 → V3 is lossless up to tier expansion', () => {
		// V2 stores tiered values as 3-element arrays, so a scalar 5 comes back as [5, 5, 5].
		const expand = (pack: PackFiles): PackFiles =>
			JSON.parse(
				JSON.stringify(pack, function (key, value) {
					const isFeature = ['weapon', 'tech'].includes(this.type);
					const tiered =
						(isFeature && ['attacks', 'accuracy', 'attack_bonus'].includes(key)) ||
						(key === 'val' && this.type === 'Kinetic');
					return tiered && typeof value === 'number' ? [value, value, value] : value;
				})
			);
		fc.assert(
			fc.property(v3Pack, (pack) => {
				const back = v2ToV3(v3ToV2(pack).files).files;
				expect(back).toSatisfy((b: PackFiles) => jsonEqual(b, expand(pack)));
			})
		);
	});

	it('writes tier arrays and text effects for Foundry', () => {
		const { files, warnings } = v3ToV2({
			'npct_t.json': [
				{ id: 'npct_t', template: true, name: 'T', description: '' },
				{
					id: 'w',
					name: 'W',
					type: 'weapon',
					weapon_type: 'Main Rifle',
					accuracy: 1,
					damage: [{ type: 'Kinetic', val: 4 }],
					range: [{ type: 'Range', val: 5 }],
					on_hit: { detail: 'Knock Prone.', add_status: [{ id: 'prone' }] }
				}
			]
		});
		expect((files['npc_features.json'] as Record<string, unknown>[])[0]).toMatchObject({
			accuracy: [1, 1, 1],
			damage: [{ type: 'Kinetic', damage: [4, 4, 4] }],
			on_hit: 'Knock Prone.'
		});
		expect(warnings).toContainEqual({
			id: 'w',
			message: 'V2 reads on_hit as text; kept its detail only'
		});
	});

	it('V2 → V3 → V2 keeps everything but power', () => {
		const v2 = loadFixture('v2-classic');
		const back = v3ToV2(v2ToV3(v2).files).files;
		const strip = (heads: unknown) =>
			(heads as Record<string, unknown>[]).map(({ power: _, ...rest }) => rest);
		expect(strip(back['npc_classes.json'])).toEqual(strip(v2['npc_classes.json']));
		expect(strip(back['npc_templates.json'])).toEqual(strip(v2['npc_templates.json']));
		expect(back['npc_features.json']).toEqual(
			(v2['npc_features.json'] as Record<string, unknown>[]).map((f) => ({
				...f,
				// The fixture spells the bonus key "HP"; V3 normalises it to "hp".
				...(f.bonus ? { bonus: { hp: 5 } } : {})
			}))
		);
	});
});
