import { describe, expect, it } from 'vitest';
import { loadFixture } from '../testing/fixtures';
import { validateFile } from './validate';
import { v2ToV3 } from '../convert/convert';

const validateAll = (pack: Record<string, unknown>) =>
	Object.entries(pack).flatMap(([file, data]) => validateFile(file, data));

describe('validateFile', () => {
	it('accepts the hand-written V3 fixture', () => {
		expect(validateAll(loadFixture('v3'))).toEqual([]);
	});

	it('accepts the hand-written V2 fixture', () => {
		expect(validateAll(loadFixture('v2-classic'))).toEqual([]);
	});

	it('finds only the real data bugs in Dustgrave once converted to V3', () => {
		// Dustgrave mixes the V2 layout with V3 feature fields, so the V2 schema rejects it.
		// Comp/Con does not know these durations (EffectDuration.ts) and wants an object
		// for bonus_damage (BonusDamage.ts).
		const issues = validateAll(v2ToV3(loadFixture('dustgrave')).files);
		expect(issues.map((i) => `${i.file}${i.path}`)).toEqual([
			'npct_horror.json/10/actions/0/add_status/0/duration',
			'npct_commando_spec_op.json/2/actions/0/add_status/0/duration',
			'npct_commando_spec_op.json/3/active_effects/0/bonus_damage'
		]);
	});

	it('accepts free-text and counted frequencies like Comp/Con does', () => {
		const pack = (frequency: string) => [
			{ id: 'npct_x', template: true, name: 'X', description: '' },
			{
				id: 'npcf_x',
				name: 'X',
				type: 'trait',
				active_effects: [{ name: 'A', detail: '', frequency }]
			}
		];
		expect(validateFile('npct_x.json', pack('see detail'))).toEqual([]);
		expect(validateFile('npct_x.json', pack('2/Round'))).toEqual([]);
		expect(validateFile('npct_x.json', pack('0/round'))).toHaveLength(1);
		expect(validateFile('npct_x.json', pack('1/week'))).toHaveLength(1);
	});

	it('reports a missing reaction trigger with a pointer to the element', () => {
		const issues = validateFile('npct_x.json', [
			{ id: 'npct_x', template: true, name: 'X', description: '' },
			{ id: 'npcf_x', name: 'X', type: 'reaction' }
		]);
		expect(issues).toEqual([
			{ file: 'npct_x.json', path: '/1', message: 'missing "trigger"', severity: 'error' }
		]);
	});

	it('requires exactly one template in a template collection', () => {
		const issues = validateFile('npct_x.json', [{ id: 'npcf_x', name: 'X', type: 'trait' }]);
		expect(issues.map((i) => i.message)).toEqual([
			'must contain exactly one template (an element with "template": true), found 0'
		]);
	});

	it('reports unknown class fields by name', () => {
		const issues = validateFile('npcc_x.json', [
			{ id: 'npcc_x', name: 'X', role: 'striker', info: {}, stats: {}, power: 100 }
		]);
		expect(issues.map((i) => i.message)).toContain('unknown field "power"');
	});

	it('suggests the nearest value for long enums', () => {
		const issues = validateFile('npct_x.json', [
			{ id: 'npct_x', template: true, name: 'X', description: '' },
			{
				id: 'f',
				name: 'F',
				type: 'trait',
				actions: [
					{
						name: 'A',
						activation: 'Quick',
						detail: '',
						add_status: [{ id: 'prone', duration: 'start_next_turn_self' }]
					}
				]
			}
		]);
		expect(issues.map((i) => i.message)).toEqual([
			'"start_next_turn_self" is not allowed; did you mean "next_turn_start_self"?'
		]);
	});

	it('ignores files it has no schema for', () => {
		expect(validateFile('custom_stats.json', 42)).toEqual([]);
	});
});
