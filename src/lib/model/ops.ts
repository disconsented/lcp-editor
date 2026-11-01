/**
 * Pure edit operations on a pack. Each returns the new files and the names of
 * the files it changed, so the caller writes only those.
 */
import { collectIds, collectionFile, deriveId, renameId, uniqueId, type IdKind } from '../ids/ids';
import { MANIFEST, fileKind, isCollectionKind, listFile, type ListKind } from './files';
import type { NpcFeature, NpcFeatureType, PackFiles } from './types';

export interface OpResult {
	files: PackFiles;
	/** Files written or created. */
	changed: string[];
	/** Files removed (for example after a collection moved to a new name). */
	removed: string[];
	/** Where the edited record now is, when the op made or moved one. */
	at?: { file: string; index: number };
}

type Rec = Record<string, unknown>;

export const prefixOf = (files: PackFiles): string => {
	const manifest = files[MANIFEST] as Rec | undefined;
	return typeof manifest?.item_prefix === 'string' ? manifest.item_prefix : '';
};

function headOf(items: unknown[], file: string): { index: number; head: Rec } | undefined {
	const marker = fileKind(file) === 'npc_class_collection' ? 'role' : 'template';
	const index = items.findIndex((x) => x && (x as Rec)[marker]);
	return index === -1 ? undefined : { index, head: items[index] as Rec };
}

/** What kind of ID the record at `file[index]` has. */
export function idKindAt(files: PackFiles, file: string, index: number): IdKind | undefined {
	const kind = fileKind(file);
	if (isCollectionKind(kind)) {
		const head = headOf(files[file] as unknown[], file);
		if (head?.index === index)
			return kind === 'npc_class_collection' ? 'npc_class' : 'npc_template';
		return 'npc_feature';
	}
	const map: Partial<Record<string, IdKind>> = {
		tags: 'tag',
		statuses: 'status',
		sitreps: 'sitrep',
		environments: 'environment',
		tables: 'table',
		npc_features_v2: 'npc_feature'
	};
	return map[kind];
}

/** The ID this record would get from its current name. */
export function derivedIdAt(
	files: PackFiles,
	file: string,
	index: number,
	name?: string
): string | undefined {
	const items = files[file] as Rec[];
	const kind = idKindAt(files, file, index);
	if (!kind) return undefined;
	const parent =
		kind === 'npc_feature' && isCollectionKind(fileKind(file))
			? String(headOf(items, file)?.head.name ?? '')
			: undefined;
	return deriveId(kind, name ?? String(items[index].name ?? ''), {
		prefix: prefixOf(files),
		parent
	});
}

const result = (files: PackFiles, before: PackFiles, at?: OpResult['at']): OpResult => {
	const changed = Object.keys(files).filter((f) => files[f] !== before[f]);
	const removed = Object.keys(before).filter((f) => !(f in files));
	return { files, changed, removed, at };
};

function withItem(files: PackFiles, file: string, index: number, item: Rec): PackFiles {
	const items = [...(files[file] as Rec[])];
	items[index] = item;
	return { ...files, [file]: items };
}

/**
 * Applies a rename and tracks where the record at `file[index]` ended up.
 */
function applyRename(
	files: PackFiles,
	from: string,
	to: string,
	at: { file: string; index: number }
): { files: PackFiles; at: { file: string; index: number } } {
	const renamed = renameId(files, from, to);
	return { files: renamed.files, at: { ...at, file: renamed.moved[at.file] ?? at.file } };
}

export function isIdTaken(files: PackFiles, id: string, except?: { file: string; index: number }) {
	const found = collectIds(files).get(id) ?? [];
	return found.some((l) => !(except && l.file === except.file && l.path === `/${except.index}`));
}

/**
 * Sets a record's name. When its ID still matches the one derived from the old
 * name, the ID follows the new name and every reference follows the ID. For a
 * class or template, feature IDs that follow the parent name follow it too.
 */
export function setName(files: PackFiles, file: string, index: number, name: string): OpResult {
	const before = files;
	const items = files[file] as Rec[];
	const item = items[index];
	const oldId = String(item.id ?? '');
	const autoId = oldId === '' || oldId === derivedIdAt(files, file, index);
	const kind = idKindAt(files, file, index);

	// Feature IDs that follow the parent name, computed before the parent changes.
	const followers: number[] =
		kind === 'npc_class' || kind === 'npc_template'
			? items.flatMap((f, i) =>
					i !== index && (f as Rec).id === derivedIdAt(files, file, i) ? [i] : []
				)
			: [];

	let next = withItem(files, file, index, { ...item, name });
	let at = { file, index };
	if (autoId) {
		const derived = derivedIdAt(next, at.file, index)!;
		const id = uniqueId(derived, (x) => isIdTaken(next, x, at));
		if (id !== oldId) {
			if (oldId) ({ files: next, at } = applyRename(next, oldId, id, at));
			else next = withItem(next, file, index, { ...(next[file] as Rec[])[index], id });
		}
	}
	for (const i of followers) {
		const f = (next[at.file] as Rec[])[i];
		const derived = derivedIdAt(next, at.file, i)!;
		const id = uniqueId(derived, (x) => isIdTaken(next, x, { file: at.file, index: i }));
		if (id !== f.id)
			({ files: next } = applyRename(next, String(f.id), id, { file: at.file, index: i }));
	}
	return result(next, before, at);
}

/** Sets an ID by hand, with every reference following it. */
export function setId(files: PackFiles, file: string, index: number, id: string): OpResult {
	const old = String((files[file] as Rec[])[index].id ?? '');
	if (!old)
		return result(withItem(files, file, index, { ...(files[file] as Rec[])[index], id }), files);
	const { files: next, at } = applyRename(files, old, id, { file, index });
	return result(next, files, at);
}

/** Sets one field by key. `undefined` removes it. */
export function setField(
	files: PackFiles,
	file: string,
	index: number,
	key: string,
	value: unknown
): OpResult {
	const item = { ...(files[file] as Rec[])[index] };
	if (value === undefined) delete item[key];
	else item[key] = value;
	return result(withItem(files, file, index, item), files);
}

/** Replaces a whole record. Use for nested edits made on a copy. */
export function setRecord(files: PackFiles, file: string, index: number, item: Rec): OpResult {
	return result(withItem(files, file, index, item), files);
}

export function newFeature(
	type: NpcFeatureType,
	id: string,
	name: string,
	base: boolean
): NpcFeature {
	const common = { id, name, base, type };
	switch (type) {
		case 'weapon':
			return {
				...common,
				type,
				weapon_type: 'Main Rifle',
				attacks: 1,
				attack_bonus: [0, 0, 0],
				accuracy: [0, 0, 0],
				damage: [{ type: 'Kinetic', val: [0, 0, 0] }],
				range: [{ type: 'Range', val: 10 }],
				tags: [],
				effect: ''
			};
		case 'tech':
			return { ...common, type, tech_type: 'Quick', tags: [], effect: '' };
		case 'reaction':
			return { ...common, type, trigger: '', effect: '', tags: [] };
		default:
			return { ...common, type, effect: '', tags: [] };
	}
}

export function addFeature(
	files: PackFiles,
	file: string,
	type: NpcFeatureType,
	base: boolean,
	name = 'New Feature'
): OpResult {
	const items = files[file] as Rec[];
	const parent = String(headOf(items, file)?.head.name ?? '');
	const derived = deriveId('npc_feature', name, { prefix: prefixOf(files), parent });
	const id = uniqueId(derived, (x) => isIdTaken(files, x));
	const next = { ...files, [file]: [...items, newFeature(type, id, name, base)] };
	return result(next, files, { file, index: items.length });
}

/** Copies a record into the same file, right after the original. */
export function duplicate(files: PackFiles, file: string, index: number): OpResult {
	const items = files[file] as Rec[];
	const copy = structuredClone(items[index]);
	copy.name = `${copy.name ?? ''} (copy)`;
	const list = [...items];
	list.splice(index + 1, 0, copy);
	const next = { ...files, [file]: list };
	const kind = idKindAt(next, file, index + 1);
	const id = kind
		? uniqueId(derivedIdAt(next, file, index + 1)!, (x) => isIdTaken(next, x))
		: String(copy.id ?? '');
	list[index + 1] = { ...copy, id };
	return result(next, files, { file, index: index + 1 });
}

export function removeRecord(files: PackFiles, file: string, index: number): OpResult {
	const items = [...(files[file] as Rec[])];
	items.splice(index, 1);
	return result({ ...files, [file]: items }, files);
}

export function removeFile(files: PackFiles, file: string): OpResult {
	const { [file]: _gone, ...rest } = files;
	return result(rest, files);
}

/** Moves a feature to another collection. A following ID is derived again. */
export function moveFeature(files: PackFiles, from: string, index: number, to: string): OpResult {
	const item = (files[from] as Rec[])[index];
	const auto = item.id === derivedIdAt(files, from, index);
	const source = [...(files[from] as Rec[])];
	source.splice(index, 1);
	const target = [...(files[to] as Rec[]), item];
	let next: PackFiles = { ...files, [from]: source, [to]: target };
	const at = { file: to, index: target.length - 1 };
	if (auto) {
		const id = uniqueId(derivedIdAt(next, to, at.index)!, (x) => isIdTaken(next, x, at));
		if (id !== item.id) next = renameId(next, String(item.id), id).files;
	}
	return result(next, files, at);
}

export function addCollection(
	files: PackFiles,
	kind: 'class' | 'template',
	name: string
): OpResult {
	const idKind = kind === 'class' ? 'npc_class' : 'npc_template';
	const id = uniqueId(deriveId(idKind, name, { prefix: prefixOf(files) }), (x) => {
		return isIdTaken(files, x) || collectionFile(x, kind) in files;
	});
	const head =
		kind === 'class'
			? {
					id,
					name,
					role: 'striker',
					info: { flavor: '', tactics: '' },
					stats: {
						activations: [1, 1, 1],
						armor: [0, 0, 0],
						hp: [10, 15, 20],
						evade: [8, 8, 8],
						edef: [8, 8, 8],
						heatcap: [8, 8, 8],
						speed: [4, 4, 4],
						sensor: [10, 10, 10],
						save: [10, 12, 14],
						hull: [0, 1, 2],
						agility: [0, 1, 2],
						systems: [0, 1, 2],
						engineering: [0, 1, 2],
						size: [[1], [1], [1]]
					}
				}
			: { id, template: true, name, description: '' };
	const file = collectionFile(id, kind);
	return result({ ...files, [file]: [head] }, files, { file, index: 0 });
}

export function addListItem(files: PackFiles, kind: ListKind, name = 'New'): OpResult {
	const file = listFile[kind];
	const items = (files[file] as Rec[] | undefined) ?? [];
	const idKind: IdKind = (
		{
			tags: 'tag',
			statuses: 'status',
			sitreps: 'sitrep',
			environments: 'environment',
			tables: 'table'
		} as const
	)[kind];
	const id = uniqueId(deriveId(idKind, name, { prefix: prefixOf(files) }), (x) =>
		isIdTaken(files, x)
	);
	const blank: Record<ListKind, Rec> = {
		tags: { id, name, description: '' },
		statuses: { id, name, type: 'Status', effects: '' },
		sitreps: { id, name, description: '' },
		environments: { id, name, description: '' },
		tables: { id, name, description: '', die: 6, results: [] }
	};
	const next = { ...files, [file]: [...items, blank[kind]] };
	return result(next, files, { file, index: items.length });
}
