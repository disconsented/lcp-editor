import { describe, expect, it } from 'vitest';
import { npcFeatureTypes } from '../../model/types';
import * as H from './hints';
import * as O from './options';

/** Each hint table and the option list it describes. */
const PAIRS: [string, H.Hints, readonly string[]][] = [
	['activations', H.ACTIVATION_HINTS, O.ACTIVATIONS],
	['frequencies', H.FREQUENCY_HINTS, O.FREQUENCIES],
	['durations', H.DURATION_HINTS, O.DURATIONS],
	['damage', H.DAMAGE_HINTS, O.DAMAGE_TYPES],
	['ranges', H.RANGE_HINTS, O.RANGE_TYPES],
	['system types', H.SYSTEM_TYPE_HINTS, O.SYSTEM_TYPES],
	['attack kinds', H.ATTACK_HINTS, O.ATTACK_KINDS],
	['resist types', H.RESIST_HINTS, O.RESIST_TYPES],
	['other effects', H.OTHER_HINTS, O.OTHER_TYPES],
	['saves', H.SAVE_HINTS, O.SAVES],
	['bonus ids', H.BONUS_HINTS, O.BONUS_IDS],
	['synergy locations', H.SYNERGY_HINTS, O.SYNERGY_LOCATIONS],
	['feature types', H.FEATURE_TYPE_HINTS, npcFeatureTypes]
];

describe('hints', () => {
	it.each(PAIRS)('%s: every hint names an option', (_, hints, options) => {
		expect(Object.keys(hints).filter((k) => !options.includes(k))).toEqual([]);
	});

	it('gives every duration, bonus id and synergy location a hint', () => {
		for (const [hints, options] of [
			[H.DURATION_HINTS, O.DURATIONS],
			[H.BONUS_HINTS, O.BONUS_IDS],
			[H.SYNERGY_HINTS, O.SYNERGY_LOCATIONS],
			[H.ACTIVATION_HINTS, O.ACTIVATIONS]
		] as const)
			expect(options.filter((o) => !hints[o])).toEqual([]);
	});
});
