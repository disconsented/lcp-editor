import { Ajv2020, type ErrorObject, type ValidateFunction } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { schemaFiles } from './generated/registry';
import { fileKind, isCollectionKind, type FileKind } from '../model/files';

const BASE = 'https://lcp.local/';

export interface Issue {
	/** File name inside the pack, e.g. `npct_horror.json`. */
	file: string;
	/** JSON pointer into the file, e.g. `/2/damage/0/val`. */
	path: string;
	message: string;
	severity: 'error' | 'warning';
}

const tierOrNumber = { anyOf: [{ type: 'number' }, { type: 'array', items: { type: 'number' } }] };
const effectOrString = (ref: string) => ({
	anyOf: [{ type: 'string' }, { $ref: ref }, { type: 'array', items: { $ref: ref } }]
});
const anyCase = (word: string) =>
	[...word].map((c) => `[${c.toUpperCase()}${c.toLowerCase()}]`).join('');

/**
 * Local changes to the vendored schemas. Each one widens the schema to match what
 * Comp/Con v3 reads, so that valid packs (for example Dustgrave) do not show errors.
 * Paths in the comments are in the compcon repo.
 */
function patch(files: Record<string, object>): Record<string, object> {
	const out = structuredClone(files) as Record<string, Record<string, unknown>>;
	const feature = out['npc_v3/npc_feature.schema.json'] as {
		allOf: { then: { properties: Record<string, unknown>; required?: string[] } }[];
	};
	// src/classes/npc/feature/NpcFeature.ts: `accuracy?: number | number[]`
	const attack = feature.allOf[1].then.properties;
	attack.accuracy = tierOrNumber;
	attack.attack_bonus = tierOrNumber;

	// src/classes/components/feature/active_effects/_activeEffectUtils.ts: mkEffect gives
	// on_hit and friends a default name, and also takes a plain string.
	const callback = structuredClone(out['common/active_effect.schema.json']);
	callback.required = ((callback.required as string[]) ?? []).filter((k) => k !== 'name');
	out['common/active_effect_callback.schema.json'] = callback;
	const weapon = feature.allOf[2].then;
	for (const key of ['on_hit', 'on_crit', 'on_attack', 'on_miss']) {
		weapon.properties[key] = effectOrString('../common/active_effect_callback.schema.json#');
	}
	// src/classes/npc/feature/NpcItem/NpcWeapon.ts: getAttacks() returns 1 when unset.
	weapon.required = weapon.required?.filter((k) => k !== 'attacks');

	// src/classes/Frequency.ts: text without "/" means unlimited, else "<uses>/<period>".
	const periods = ['turn', 'round', 'scene', 'encounter', 'mission'].map(anyCase).join('|');
	out['enums/frequency.schema.json'] = {
		type: 'string',
		pattern: `^(?:[^/]*|\\s*[1-9]\\d*\\s*/\\s*(?:${periods})\\s*)$`
	};
	// src/classes/components/feature/active_effects/effect_subtype/EffectDuration.ts
	const duration = out['enums/durationV3.schema.json'] as { enum: string[] };
	for (const value of [
		'start_turn_self',
		'start_turn_target',
		'end_turn_self',
		'end_turn_target'
	]) {
		if (!duration.enum.includes(value)) duration.enum.push(value);
	}
	return out;
}

const schemaForKind: Partial<Record<FileKind, string>> = {
	manifest: 'manifest.schema.json',
	tags: 'tags.schema.json',
	statuses: 'statuses.schema.json',
	sitreps: 'sitreps.schema.json',
	environments: 'environments.schema.json',
	tables: 'tables.schema.json',
	npc_classes_v2: 'npc_classes.schema.json',
	npc_templates_v2: 'npc_templates.schema.json'
};

let ajv: Ajv2020 | undefined;
const compiled = new Map<string, ValidateFunction>();

function getValidator(schemaFile: string): ValidateFunction {
	if (!ajv) {
		ajv = new Ajv2020({ strict: false, allErrors: true, verbose: true });
		addFormats(ajv);
		for (const [name, schema] of Object.entries(patch(schemaFiles))) {
			const { $schema: _, ...rest } = schema as Record<string, unknown>;
			ajv.addSchema({ ...rest, $id: BASE + name });
		}
	}
	let fn = compiled.get(schemaFile);
	if (!fn) {
		fn = ajv.getSchema(BASE + schemaFile);
		if (!fn) throw new Error(`no schema ${schemaFile}`);
		compiled.set(schemaFile, fn);
	}
	return fn;
}

/**
 * Ajv reports every failed branch of an anyOf/oneOf. Keep the most specific
 * errors only, so a bad field produces one line instead of five.
 */
function simplify(errors: ErrorObject[]): ErrorObject[] {
	const deepest = new Map<string, ErrorObject[]>();
	for (const e of errors) {
		if (e.keyword === 'if') continue;
		const list = deepest.get(e.instancePath) ?? [];
		list.push(e);
		deepest.set(e.instancePath, list);
	}
	const out: ErrorObject[] = [];
	for (const [path, list] of deepest) {
		const hasChildErrors = [...deepest.keys()].some((p) => p !== path && p.startsWith(path + '/'));
		// When a deeper path failed, errors here are usually other anyOf branches
		// ("must be object", "must be array"). Keep only the structural ones.
		const concrete = list.filter(
			(e) =>
				!['anyOf', 'oneOf', 'allOf'].includes(e.keyword) &&
				(!hasChildErrors || ['required', 'additionalProperties'].includes(e.keyword))
		);
		if (hasChildErrors && concrete.length === 0) continue;
		// Merge "must be object" + "must be array" from anyOf branches into one error.
		const types = concrete.filter((e) => e.keyword === 'type');
		if (types.length > 1) {
			const names = types.map((e) => (e.params as { type: string }).type);
			out.push({ ...types[0], message: `must be ${[...new Set(names)].join(' or ')}` });
		}
		const seen = new Set<string>(types.length > 1 ? types.map((e) => e.keyword + e.message) : []);
		for (const e of concrete.length ? concrete : list) {
			const key = e.keyword + (e.message ?? '');
			if (seen.has(key)) continue;
			seen.add(key);
			out.push(e);
		}
	}
	return out;
}

function distance(a: string, b: string): number {
	const row = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		let prev = row[0];
		row[0] = i;
		for (let j = 1; j <= b.length; j++) {
			const next = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
			prev = row[j];
			row[j] = next;
		}
	}
	return row[b.length];
}

/** The allowed value nearest to `value`, by edit distance or by shared words. */
function closest(value: string, allowed: string[]): string | undefined {
	const words = (s: string) =>
		s
			.toLowerCase()
			.split(/[^a-z0-9]+/)
			.sort()
			.join(' ');
	const same = allowed.find((a) => words(a) === words(value));
	if (same) return same;
	const best = allowed
		.map((a) => [a, distance(value.toLowerCase(), a.toLowerCase())] as const)
		.sort((x, y) => x[1] - y[1])[0];
	return best && best[1] <= Math.max(2, value.length / 3) ? best[0] : undefined;
}

function message(e: ErrorObject): string {
	if (e.keyword === 'additionalProperties') {
		return `unknown field "${(e.params as { additionalProperty: string }).additionalProperty}"`;
	}
	if (e.keyword === 'enum') {
		const allowed = (e.params as { allowedValues: unknown[] }).allowedValues.map(String);
		if (allowed.length <= 8) return `must be one of ${allowed.join(', ')}`;
		const near = closest(String(e.data), allowed);
		return `"${String(e.data)}" is not allowed${near ? `; did you mean "${near}"?` : ''}`;
	}
	if (e.keyword === 'required') {
		return `missing "${(e.params as { missingProperty: string }).missingProperty}"`;
	}
	return e.message ?? e.keyword;
}

function run(file: string, schemaFile: string, data: unknown, prefix = ''): Issue[] {
	const fn = getValidator(schemaFile);
	if (fn(data)) return [];
	return simplify(fn.errors ?? []).map((e) => ({
		file,
		path: prefix + e.instancePath,
		message: message(e),
		severity: 'error'
	}));
}

/**
 * Validates a V3 collection element by element. The upstream collection schema
 * uses oneOf over class, template and feature, which gives unreadable errors.
 */
function validateCollection(file: string, data: unknown, kind: FileKind): Issue[] {
	if (!Array.isArray(data)) {
		return [{ file, path: '', message: 'must be an array', severity: 'error' }];
	}
	const isClass = kind === 'npc_class_collection';
	const marker = isClass ? 'role' : 'template';
	const heads = data.flatMap((item, i) => (item && item[marker] ? [i] : []));
	const issues: Issue[] = [];
	if (heads.length !== 1) {
		issues.push({
			file,
			path: '',
			message: `must contain exactly one ${isClass ? 'class (an element with "role")' : 'template (an element with "template": true)'}, found ${heads.length}`,
			severity: 'error'
		});
	}
	data.forEach((item, i) => {
		const schema = heads.includes(i)
			? isClass
				? 'npc_v3/npc_class.schema.json'
				: 'npc_v3/npc_template.schema.json'
			: 'npc_v3/npc_feature.schema.json';
		issues.push(...run(file, schema, item, `/${i}`));
	});
	return issues;
}

const V2_FEATURE_DEFS = ['Trait', 'Weapon', 'Reaction', 'System', 'Tech'];

/**
 * Validates a V2 feature list element by element, against the definition that
 * matches each feature's `type`. The upstream schema uses anyOf over all types.
 */
function validateV2Features(file: string, data: unknown): Issue[] {
	if (!Array.isArray(data)) {
		return [{ file, path: '', message: 'must be an array', severity: 'error' }];
	}
	return data.flatMap((item, i) => {
		const type = String(item?.type ?? '');
		if (!V2_FEATURE_DEFS.includes(type)) {
			return [
				{
					file,
					path: `/${i}/type`,
					message: `must be one of ${V2_FEATURE_DEFS.join(', ')}`,
					severity: 'error' as const
				}
			];
		}
		return run(file, `npc_features.schema.json#/definitions/INpc${type}`, item, `/${i}`);
	});
}

export function validateFile(file: string, data: unknown): Issue[] {
	const kind = fileKind(file);
	if (isCollectionKind(kind)) return validateCollection(file, data, kind);
	if (kind === 'npc_features_v2') return validateV2Features(file, data);
	const schemaFile = schemaForKind[kind];
	if (!schemaFile) return [];
	return run(file, schemaFile, data);
}
