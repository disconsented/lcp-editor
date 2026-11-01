import { describe, expect, it } from 'vitest';
import { formatTiers, isPerTier, parseCell, parseTiers, tierCells } from './tiers';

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

	it('parses one tier, with | for a choice', () => {
		expect(parseCell(' 2 ')).toBe(2);
		expect(parseCell('1|2')).toEqual([1, 2]);
		expect(parseCell('1d6+2')).toBe('1d6+2');
		expect(parseCell('')).toBeUndefined();
	});

	it('tells flat values from per-tier ones', () => {
		expect(isPerTier([1, 2, 3])).toBe(true);
		expect(isPerTier([[1], [1, 2], [2]])).toBe(true);
		expect(isPerTier([4, 4, 4])).toBe(false);
		expect(isPerTier([[1], [1], [1]])).toBe(false);
		expect(isPerTier(4)).toBe(false);
	});

	it('spreads values over three tiers', () => {
		expect(tierCells(4)).toEqual([4, 4, 4]);
		expect(tierCells([1, 2])).toEqual([1, 2, 2]);
		expect(tierCells(undefined)).toEqual([undefined, undefined, undefined]);
	});
});
