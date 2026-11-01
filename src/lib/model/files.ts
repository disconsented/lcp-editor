/**
 * File layout of an unzipped LCP. Names and rules follow Comp/Con's loader
 * (compcon src/io/ContentPackParser.ts).
 */
export type FileKind =
	| 'manifest'
	| 'tags'
	| 'statuses'
	| 'sitreps'
	| 'environments'
	| 'tables'
	| 'npc_class_collection'
	| 'npc_template_collection'
	| 'npc_classes_v2'
	| 'npc_templates_v2'
	| 'npc_features_v2'
	| 'other';

const fixed: Record<string, FileKind> = {
	'lcp_manifest.json': 'manifest',
	'tags.json': 'tags',
	'statuses.json': 'statuses',
	'sitreps.json': 'sitreps',
	'environments.json': 'environments',
	'tables.json': 'tables',
	'npc_classes.json': 'npc_classes_v2',
	'npc_templates.json': 'npc_templates_v2'
};

export function fileKind(name: string): FileKind {
	if (fixed[name]) return fixed[name];
	if (!name.endsWith('.json')) return 'other';
	if (name.startsWith('npcc_')) return 'npc_class_collection';
	if (name.startsWith('npct_')) return 'npc_template_collection';
	// Comp/Con reads every other `npc_*.json` as a list of features.
	if (name.startsWith('npc_')) return 'npc_features_v2';
	return 'other';
}

export const isV2NpcKind = (kind: FileKind) =>
	kind === 'npc_classes_v2' || kind === 'npc_templates_v2' || kind === 'npc_features_v2';

export const isCollectionKind = (kind: FileKind) =>
	kind === 'npc_class_collection' || kind === 'npc_template_collection';

/** Files whose content is a flat array of `{ id, name, ... }` records. */
export const listKinds = ['tags', 'statuses', 'sitreps', 'environments', 'tables'] as const;
export type ListKind = (typeof listKinds)[number];

export const listFile: Record<ListKind, string> = {
	tags: 'tags.json',
	statuses: 'statuses.json',
	sitreps: 'sitreps.json',
	environments: 'environments.json',
	tables: 'tables.json'
};

export const MANIFEST = 'lcp_manifest.json';
