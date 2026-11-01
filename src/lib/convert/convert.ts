/**
 * Converts the NPC files of a pack between the V2 layout (npc_classes.json,
 * npc_templates.json, npc_*.json feature lists) and the V3 layout (one npcc_ or
 * npct_ collection per class or template). Files that are not NPC data pass
 * through unchanged.
 *
 * V2 → V3 resolves feature owners the way Comp/Con does on load
 * (compcon src/io/ContentPackParser.ts): origin id, then origin object, then
 * base_features/optional_features lists.
 */
import { MANIFEST, fileKind, isCollectionKind, isV2NpcKind } from '../model/files';
import type { NpcFeature, NpcFeatureType, PackFiles } from '../model/types';
import { orderKeys } from '../model/json';
import { bonusesToV2, bonusesToV3 } from './bonus';

export interface Warning {
	/** Id of the record the warning is about, when there is one. */
	id?: string;
	message: string;
}

export interface ConvertResult {
	files: PackFiles;
	warnings: Warning[];
}

type Rec = Record<string, unknown>;
type V2Head = Rec & {
	id: string;
	name: string;
	base_features?: string[];
	optional_features?: string[];
	power?: number;
};

export type NpcFormat = 'v2' | 'v3' | 'mixed' | 'none';

export function detectNpcFormat(files: PackFiles): NpcFormat {
	const kinds = Object.keys(files).map(fileKind);
	const v2 = kinds.some(isV2NpcKind);
	const v3 = kinds.some(isCollectionKind);
	if (v2 && v3) return 'mixed';
	if (v2) return 'v2';
	if (v3) return 'v3';
	return 'none';
}

const asArray = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
const clone = <T>(value: T): T => structuredClone(value);

/** `npct_horror` → `npct_horror.json`; `horror` → `npct_horror.json`. */
function collectionFileName(prefix: 'npcc_' | 'npct_', id: string, taken: Set<string>): string {
	const stem = (id.startsWith(prefix) ? id : prefix + id).replace(/[^\w.-]+/g, '_');
	let name = `${stem}.json`;
	for (let i = 2; taken.has(name); i++) name = `${stem}_${i}.json`;
	taken.add(name);
	return name;
}

const FEATURE_KEY_ORDER = ['id', 'name', 'base', 'type'];

function featureToV3(raw: Rec, base: boolean): NpcFeature {
	const f = clone(raw);
	delete f.origin;
	f.type = (typeof f.type === 'string' ? f.type.toLowerCase() : 'trait') as NpcFeatureType;
	f.base = base;
	bonusesToV3(f);
	if (Array.isArray(f.damage)) {
		f.damage = (f.damage as Rec[]).map((d) => {
			if (!('damage' in d) || 'val' in d) return d;
			const { damage, ...rest } = d;
			return orderKeys({ ...rest, val: damage }, ['type', 'val']);
		});
	}
	return orderKeys(f, FEATURE_KEY_ORDER) as NpcFeature;
}

export function v2ToV3(input: PackFiles): ConvertResult {
	const warnings: Warning[] = [];
	const files: PackFiles = {};
	const classes: V2Head[] = [];
	const templates: V2Head[] = [];
	const features: { feature: Rec; file: string }[] = [];

	for (const [name, data] of Object.entries(input)) {
		const kind = fileKind(name);
		if (kind === 'npc_classes_v2') classes.push(...asArray<V2Head>(data));
		else if (kind === 'npc_templates_v2') templates.push(...asArray<V2Head>(data));
		else if (kind === 'npc_features_v2') {
			for (const feature of asArray<Rec>(data)) features.push({ feature, file: name });
		} else files[name] = clone(data);
	}

	type Owner = { kind: 'class' | 'template'; head: V2Head; members: NpcFeature[] };
	const owners: Owner[] = [
		...classes.map((head) => ({ kind: 'class' as const, head, members: [] })),
		...templates.map((head) => ({ kind: 'template' as const, head, members: [] }))
	];
	const byId = new Map(owners.map((o) => [o.head.id, o]));
	const listed = new Map<string, { owner: Owner; base: boolean }>();
	for (const owner of owners) {
		for (const [list, base] of [
			[owner.head.base_features, true],
			[owner.head.optional_features, false]
		] as const) {
			for (const id of list ?? []) {
				const prior = listed.get(id);
				if (prior && prior.owner !== owner) {
					warnings.push({
						id,
						message: `listed by both ${prior.owner.head.id} and ${owner.head.id}; kept in ${prior.owner.head.id}`
					});
					continue;
				}
				listed.set(id, { owner, base });
			}
		}
	}

	const orphans: Rec[] = [];
	const seen = new Set<string>();
	for (const { feature } of features) {
		const id = String(feature.id);
		seen.add(id);
		const origin = feature.origin as Rec | string | undefined;
		let owner: Owner | undefined;
		let base: boolean | undefined;

		// Owner by origin id, then by the head's ID lists, then by origin name.
		// Names come last because two classes may share one.
		const fromList = listed.get(id);
		if (typeof origin === 'string') owner = byId.get(origin);
		if (!owner && fromList) owner = fromList.owner;
		if (!owner && origin && typeof origin === 'object' && typeof origin.name === 'string') {
			const type = String(origin.type ?? '').toLowerCase();
			const name = origin.name.toLowerCase();
			owner = owners.find((o) => o.kind === type && o.head.name.toLowerCase() === name);
			if (owner && typeof origin.base === 'boolean') base = origin.base;
		}
		if (fromList && fromList.owner === owner) base = fromList.base;
		base ??= typeof feature.base === 'boolean' ? feature.base : false;

		if (!owner) {
			orphans.push(featureToV3(feature, base));
			warnings.push({ id, message: 'has no class or template; kept in npc_features.json' });
			continue;
		}
		owner.members.push(featureToV3(feature, base));
	}

	for (const [id, { owner }] of listed) {
		if (!seen.has(id)) warnings.push({ id, message: `listed by ${owner.head.id} but not defined` });
	}

	const taken = new Set(Object.keys(files));
	for (const owner of owners) {
		const {
			base_features: _base,
			optional_features: _optional,
			power,
			...rest
		} = clone(owner.head);
		if (power !== undefined) {
			warnings.push({
				id: owner.head.id,
				message: `"power" (${power}) is not used by V3 and was dropped`
			});
		}
		const head =
			owner.kind === 'template'
				? orderKeys({ ...rest, template: true }, ['id', 'template', 'name'])
				: rest;
		const prefix = owner.kind === 'class' ? 'npcc_' : 'npct_';
		files[collectionFileName(prefix, owner.head.id, taken)] = [head, ...owner.members];
	}
	if (orphans.length) files['npc_features.json'] = orphans;

	const manifest = files[MANIFEST];
	if (manifest && typeof manifest === 'object') (manifest as Rec).v3 = true;

	return { files, warnings };
}

const V2_TYPE: Record<string, string> = {
	trait: 'Trait',
	system: 'System',
	reaction: 'Reaction',
	tech: 'Tech',
	weapon: 'Weapon'
};

/** Fields the V2 readers (Foundry, Comp/Con 2) do not read. They are kept, but reported. */
const V3_ONLY_FEATURE = ['active_effects', 'build_feature', 'deprecated'];
const V3_ONLY_TEMPLATE = [
	'forceTag',
	'prohibitTemplates',
	'optionalMin',
	'optionalMax',
	'optionalPerTier',
	'optionalClassMin',
	'optionalClassMax',
	'optionalClassPerTier',
	'caveat'
];
const V3_ONLY_CLASS = ['optionalClassMin', 'optionalClassMax', 'optionalClassPerTier', 'forceTag'];

function reportV3Only(record: Rec, keys: string[], warnings: Warning[]) {
	const used = keys.filter((k) => record[k] !== undefined);
	if (used.length) {
		warnings.push({ id: String(record.id), message: `V2 ignores ${used.join(', ')}` });
	}
}

const toTiers = (value: unknown): unknown =>
	Array.isArray(value) ? value : value === undefined ? value : [value, value, value];

const effectText = (value: unknown): string =>
	typeof value === 'string'
		? value
		: [value]
				.flat()
				.map((e) => String((e as Rec)?.detail ?? ''))
				.filter(Boolean)
				.join('\n');

/**
 * Writes the V2 layout that foundryvtt-lancer imports
 * (src/module/util/lcps.ts, src/module/models/items/npc_feature.ts):
 * capitalised types, tiered `damage` arrays, text `on_hit`, flat `bonus` objects.
 */
export function v3ToV2(input: PackFiles): ConvertResult {
	const warnings: Warning[] = [];
	const files: PackFiles = {};
	const classes: Rec[] = [];
	const templates: Rec[] = [];
	const features: Rec[] = [];

	for (const [name, data] of Object.entries(input)) {
		const kind = fileKind(name);
		if (kind === 'npc_features_v2') {
			features.push(...asArray<Rec>(data).map((f) => clone(f)));
			continue;
		}
		if (kind === 'npc_classes_v2') {
			classes.push(...clone(asArray<Rec>(data)));
			continue;
		}
		if (kind === 'npc_templates_v2') {
			templates.push(...clone(asArray<Rec>(data)));
			continue;
		}
		if (!isCollectionKind(kind)) {
			files[name] = clone(data);
			continue;
		}
		const isClass = kind === 'npc_class_collection';
		const items = asArray<Rec>(data);
		const head = items.find((x) => x && (isClass ? x.role : x.template));
		if (!head) {
			warnings.push({ message: `${name} has no ${isClass ? 'class' : 'template'}; skipped` });
			continue;
		}
		const members = items.filter((x) => x !== head) as NpcFeature[];
		const { template: _template, ...rest } = clone(head);
		reportV3Only(rest, isClass ? V3_ONLY_CLASS : V3_ONLY_TEMPLATE, warnings);
		if (isClass && (rest.info as Rec | undefined)?.terse !== undefined) {
			warnings.push({ id: String(rest.id), message: 'V2 ignores info.terse' });
		}
		const v2Head = orderKeys(
			{
				...rest,
				base_features: members.filter((f) => f.base).map((f) => f.id),
				optional_features: members.filter((f) => !f.base).map((f) => f.id),
				power: 0
			},
			['id', 'name']
		);
		(isClass ? classes : templates).push(v2Head);

		for (const member of members) {
			const f = clone(member) as Rec;
			const base = !!f.base;
			delete f.base;
			f.type = V2_TYPE[String(f.type ?? 'trait').toLowerCase()] ?? f.type;
			f.origin = { type: isClass ? 'Class' : 'Template', name: head.name, base };
			// Foundry walks `damage[i].damage` by tier and skips anything that is not an array.
			if (Array.isArray(f.damage)) {
				f.damage = (f.damage as Rec[]).map((d) => {
					if (!('val' in d) || 'damage' in d) return d;
					const { val, ...other } = d;
					return orderKeys({ ...other, damage: toTiers(val) }, ['type', 'damage']);
				});
			}
			for (const key of ['accuracy', 'attack_bonus', 'attacks']) {
				if (f[key] !== undefined) f[key] = toTiers(f[key]);
			}
			if (!bonusesToV2(f)) {
				warnings.push({ id: String(f.id), message: 'bonuses have no V2 form; kept as a V3 array' });
			}
			reportV3Only(f, V3_ONLY_FEATURE, warnings);
			for (const key of ['on_hit', 'on_crit', 'on_attack', 'on_miss']) {
				if (f[key] !== undefined && typeof f[key] !== 'string') {
					f[key] = effectText(f[key]);
					warnings.push({
						id: String(f.id),
						message: `V2 reads ${key} as text; kept its detail only`
					});
				}
			}
			features.push(orderKeys(f, ['id', 'name', 'origin', 'type']));
		}
	}

	if (classes.length) files['npc_classes.json'] = classes;
	if (templates.length) files['npc_templates.json'] = templates;
	if (features.length) files['npc_features.json'] = features;

	const manifest = files[MANIFEST];
	if (manifest && typeof manifest === 'object') delete (manifest as Rec).v3;

	return { files, warnings };
}
