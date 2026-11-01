/**
 * ID derivation and renaming. IDs come from names, so authors rarely type one.
 * Type prefixes follow core data: npct_horror, npcf_..., tg_burn, sitrep_control,
 * env_extremecold.
 */
import { fileKind, isCollectionKind } from '../model/files';
import type { PackFiles } from '../model/types';

export type IdKind =
	| 'npc_class'
	| 'npc_template'
	| 'npc_feature'
	| 'tag'
	| 'status'
	| 'sitrep'
	| 'environment'
	| 'table';

const typePrefix: Record<IdKind, string> = {
	npc_class: 'npcc_',
	npc_template: 'npct_',
	npc_feature: 'npcf_',
	tag: 'tg_',
	status: '',
	sitrep: 'sitrep_',
	environment: 'env_',
	table: 'table_'
};

export function slugify(text: string): string {
	return text
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '_')
		.replace(/^_+|_+$/g, '');
}

/** The pack prefix, from the manifest `item_prefix`, made safe for IDs. */
export const packPrefix = (itemPrefix: unknown): string =>
	typeof itemPrefix === 'string' ? slugify(itemPrefix) : '';

export interface DeriveOptions {
	prefix?: string;
	/** Name of the class or template that owns a feature. */
	parent?: string;
}

export function deriveId(kind: IdKind, name: string, opts: DeriveOptions = {}): string {
	const parts = [opts.prefix, kind === 'npc_feature' ? opts.parent : undefined, name]
		.map((p) => (p ? slugify(p) : ''))
		.filter(Boolean);
	return typePrefix[kind] + (parts.join('_') || 'new');
}

/** Adds `_2`, `_3`, ... until the ID is free. */
export function uniqueId(id: string, taken: (id: string) => boolean): string {
	if (!taken(id)) return id;
	let i = 2;
	while (taken(`${id}_${i}`)) i++;
	return `${id}_${i}`;
}

export interface IdLocation {
	file: string;
	/** JSON pointer of the record that has this ID. */
	path: string;
}

/** Every record ID in the pack, with where it is defined. */
export function collectIds(files: PackFiles): Map<string, IdLocation[]> {
	const out = new Map<string, IdLocation[]>();
	for (const [file, data] of Object.entries(files)) {
		if (!Array.isArray(data)) continue;
		data.forEach((item, i) => {
			const id = item && typeof item === 'object' ? (item as { id?: unknown }).id : undefined;
			if (typeof id !== 'string' || !id) return;
			const list = out.get(id) ?? [];
			list.push({ file, path: `/${i}` });
			out.set(id, list);
		});
	}
	return out;
}

/** Keys whose values are prose. A rename never changes text inside them. */
const PROSE_KEYS = new Set([
	'name',
	'description',
	'detail',
	'effect',
	'trigger',
	'flavor',
	'tactics',
	'terse',
	'caveat',
	'on_hit',
	'on_crit',
	'on_miss',
	'on_attack'
]);

function replaceDeep(value: unknown, from: string, to: string, key?: string): [unknown, number] {
	if (typeof value === 'string') {
		return value === from && !PROSE_KEYS.has(key ?? '') ? [to, 1] : [value, 0];
	}
	if (Array.isArray(value)) {
		let n = 0;
		const out = value.map((v) => {
			const [r, c] = replaceDeep(v, from, to, key);
			n += c;
			return r;
		});
		return n ? [out, n] : [value, 0];
	}
	if (value && typeof value === 'object') {
		let n = 0;
		const out: Record<string, unknown> = {};
		for (const [k, v] of Object.entries(value)) {
			const [r, c] = replaceDeep(v, from, to, k);
			n += c;
			out[k] = r;
		}
		return n ? [out, n] : [value, 0];
	}
	return [value, 0];
}

export interface RenameResult {
	files: PackFiles;
	/** Old file name to new file name, for collections whose head ID changed. */
	moved: Record<string, string>;
	/** Number of values changed, including the record's own ID. */
	count: number;
}

/** File name for a V3 collection with this head ID, as `v2ToV3` writes it. */
export function collectionFile(id: string, kind: 'class' | 'template'): string {
	const prefix = kind === 'class' ? 'npcc_' : 'npct_';
	return `${(id.startsWith(prefix) ? id : prefix + id).replace(/[^\w.-]+/g, '_')}.json`;
}

/**
 * Renames an ID everywhere in the pack: the record itself and every reference
 * to it. A collection whose head ID changes moves to a matching file name,
 * unless that name is taken.
 */
export function renameId(files: PackFiles, from: string, to: string): RenameResult {
	if (from === to) return { files, moved: {}, count: 0 };
	const out: PackFiles = {};
	const moved: Record<string, string> = {};
	let count = 0;
	for (const [file, data] of Object.entries(files)) {
		const [next, n] = replaceDeep(data, from, to);
		count += n;
		let name = file;
		const kind = fileKind(file);
		if (n && isCollectionKind(kind) && Array.isArray(next)) {
			const marker = kind === 'npc_class_collection' ? 'role' : 'template';
			const head = next.find((x) => x && (x as Record<string, unknown>)[marker]) as
				{ id?: string } | undefined;
			const ownKind = kind === 'npc_class_collection' ? 'class' : 'template';
			if (head?.id === to && file === collectionFile(from, ownKind)) {
				const target = collectionFile(to, ownKind);
				if (!(target in files)) {
					name = target;
					moved[file] = target;
				}
			}
		}
		out[name] = next;
	}
	return { files: out, moved, count };
}
