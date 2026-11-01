import { describe, expect, it } from 'vitest';
import { formatTiers, parseTiers } from './tiers';

describe('tiers', () => {
	it('parses per-tier and single values', () => {
		expect(parseTiers('2/3/4')).toEqual([2, 3, 4]);
		expect(parseTiers('2 3 4')).toEqual([2, 3, 4]);
		expect(parseTiers('2,3, 4')).toEqual([2, 3, 4]);
		expect(parseTiers('5')).toBe(5);
		expect(parseTiers('5', { tiered: true })).toEqual([5, 5, 5]);
		expect(parseTiers('1d6/1d6+2/2d6')).toEqual(['1d6', '1d6+2', '2d6']);
		expect(parseTiers('')).toBeUndefined();
	});

	it('repeats the last value when two are given', () => {
		expect(parseTiers('1/2')).toEqual([1, 2, 2]);
	});

	it('formats back', () => {
		expect(formatTiers([2, 3, 4])).toBe('2/3/4');
		expect(formatTiers(5)).toBe('5');
		expect(formatTiers([[1], [1], [2]])).toBe('1/1/2');
		expect(formatTiers(undefined)).toBe('');
	});
});
