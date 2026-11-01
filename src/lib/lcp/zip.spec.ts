import { zipSync, strToU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import { loadFixture } from '../testing/fixtures';
import { lcpFileName, packLcp, unpackLcp } from './zip';

describe('lcp zip', () => {
	it('round-trips a pack', () => {
		const files = loadFixture('v3');
		expect(unpackLcp(packLcp(files))).toEqual({ files, errors: [] });
	});

	it('flattens a top-level folder and reports bad JSON', () => {
		const zip = zipSync({
			'pack/lcp_manifest.json': strToU8('{"name":"x"}'),
			'pack/tags.json': strToU8('[oops'),
			'pack/readme.txt': strToU8('hi')
		});
		const r = unpackLcp(zip);
		expect(r.files).toEqual({ 'lcp_manifest.json': { name: 'x' } });
		expect(r.errors.map((e) => e.file)).toEqual(['tags.json']);
	});

	it('names exports after the manifest', () => {
		expect(lcpFileName({ name: 'LANCER: Dustgrave', version: '2.0.3' })).toBe(
			'lancer-dustgrave_2.0.3.lcp'
		);
	});
});
