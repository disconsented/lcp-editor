/**
 * V2 flat bonus objects to V3 bonus arrays and back.
 * Port of compcon src/classes/npc/feature/v2compat.ts.
 */
import type { IBonusData } from '../schema/generated/common';

const V2_STAT_TO_BONUS_ID: Record<string, string> = {
	hp: 'hp',
	armor: 'armor',
	size: 'size',
	structure: 'structure',
	stress: 'stress',
	speed: 'speed',
	evasion: 'evasion',
	edef: 'edef',
	edefense: 'edef',
	heatcap: 'heatcap',
	heatcapacity: 'heatcap',
	repcap: 'repcap',
	repaircapacity: 'repcap',
	save: 'save',
	savetarget: 'save',
	sensor: 'sensor',
	sensors: 'sensor',
	sensorrange: 'sensor',
	techattack: 'tech_attack',
	tech_attack: 'tech_attack',
	activations: 'activations',
	grapple: 'grapple',
	ram: 'ram',
	hull: 'hull',
	agi: 'agility',
	agility: 'agility',
	sys: 'systems',
	systems: 'systems',
	eng: 'engineering',
	engineering: 'engineering',
	attack: 'attack',
	attackbonus: 'attack'
};

const normKey = (key: string) => key.toLowerCase().replace(/[\s_-]/g, '');

export const resolveBonusId = (v2Key: string) =>
	V2_STAT_TO_BONUS_ID[normKey(v2Key)] ?? normKey(v2Key);

const isFlat = (value: unknown): value is Record<string, unknown> =>
	!!value && typeof value === 'object' && !Array.isArray(value);

type Flags = { overwrite?: boolean; replace?: boolean };
const sources: [key: 'bonus' | 'override' | 'replace', flags: Flags][] = [
	['bonus', {}],
	['override', { overwrite: true, replace: true }],
	['replace', { replace: true }]
];

/** Moves V2 `bonus`/`override`/`replace` objects into `bonuses`. Safe on V3 data. */
export function bonusesToV3(feature: Record<string, unknown>): void {
	const extra: IBonusData[] = [];
	for (const [key, flags] of sources) {
		const value = feature[key];
		if (!isFlat(value)) continue;
		for (const [id, val] of Object.entries(value)) {
			extra.push({ id: resolveBonusId(id), val: val as IBonusData['val'], ...flags });
		}
		delete feature[key];
	}
	if (extra.length) {
		feature.bonuses = [...((feature.bonuses as IBonusData[]) ?? []), ...extra];
	}
}

const flagKey = (b: IBonusData): 'bonus' | 'override' | 'replace' | undefined => {
	const { id: _id, val: _val, overwrite, replace, ...rest } = b;
	if (Object.keys(rest).length) return undefined;
	if (overwrite && replace) return 'override';
	if (replace && !overwrite) return 'replace';
	if (!overwrite && !replace) return 'bonus';
	return undefined;
};

/**
 * Moves V3 `bonuses` back into V2 flat objects when every entry has a V2 form.
 * Returns false and leaves the feature unchanged otherwise.
 */
export function bonusesToV2(feature: Record<string, unknown>): boolean {
	const bonuses = feature.bonuses;
	if (!Array.isArray(bonuses) || bonuses.length === 0) return true;
	const keys = (bonuses as IBonusData[]).map(flagKey);
	const flattenable = (bonuses as IBonusData[]).every(
		(b, i) =>
			keys[i] !== undefined &&
			resolveBonusId(b.id) === b.id &&
			!isFlat(feature[keys[i]!]) &&
			!Array.isArray(b.val)
	);
	if (!flattenable) return false;
	// V2 → V3 appends in bonus, override, replace order; keep that order to round-trip.
	const order = keys.map((k) => sources.findIndex(([s]) => s === k));
	if (order.some((o, i) => i > 0 && o < order[i - 1])) return false;
	(bonuses as IBonusData[]).forEach((b, i) => {
		const key = keys[i]!;
		const target = (feature[key] as Record<string, unknown>) ?? {};
		if (b.id in target) return;
		target[b.id] = b.val;
		feature[key] = target;
	});
	const total = sources.reduce(
		(n, [k]) => n + Object.keys((feature[k] as object | undefined) ?? {}).length,
		0
	);
	if (total !== bonuses.length) {
		for (const [k] of sources) delete feature[k];
		return false;
	}
	delete feature.bonuses;
	return true;
}
