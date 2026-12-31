import { beforeAll, describe, expect, it } from 'vitest';
import { loadFixture } from '../testing/fixtures';
import { loadCore } from '../core/core';
import { fakeCoreFetch } from '../testing/core';
import { checkPack } from './check';

describe('checkPack', () => {
	beforeAll(async () => {
		// Before the load: no core data must not mean false "unknown tag" warnings.
		expect(checkPack(loadFixture('v3'))).toEqual([]);
		await loadCore(fakeCoreFetch);
	});

	it('passes the V3 fixture', () => {
		expect(checkPack(loadFixture('v3'))).toEqual([]);
	});

	it('asks to convert a V2 pack', () => {
		const issues = checkPack(loadFixture('v2-classic'));
		expect(issues.map((i) => i.message)).toContain(
			'NPC data uses the V2 layout. Convert it to V3 to edit it here.'
		);
	});

	it('finds duplicate IDs, core clashes and unknown references', () => {
		const issues = checkPack({
			'tags.json': [{ id: 'tg_mine_x', name: 'X', description: '' }],
			'npct_a.json': [
				{
					id: 'npct_a',
					template: true,
					name: 'A',
					description: '',
					prohibitTemplates: ['npct_elite', 'npct_gone']
				},
				{
					id: 'npct_elite',
					name: 'F',
					type: 'trait',
					tags: [{ id: 'tg_mine_x' }, { id: 'tg_burn' }, { id: 'tg_typo' }]
				},
				{ id: 'npct_elite', name: 'G', type: 'trait' }
			]
		});
		expect(issues.map((i) => `${i.severity} ${i.path} ${i.message}`)).toEqual([
			'error /1/id ID "npct_elite" is used 2 times',
			'error /2/id ID "npct_elite" is used 2 times',
			'warning /1/id ID "npct_elite" is also core Elite; the pack will replace or clash with it',
			'warning /0/prohibitTemplates/1 unknown template "npct_gone"',
			'warning /1/tags/2/id unknown tag "tg_typo"'
		]);
	});
});
