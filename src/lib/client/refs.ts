/** Option lists for reference pickers: everything the author can point at. */
import { coreNpcTemplates, coreStatuses, coreTags, type RefEntry } from '../core/core';
import type { PackFiles } from '../model/types';
import type { ExternalRefs } from '../model/check';
import { fileKind } from '../model/files';

type Rec = Record<string, unknown>;

const entry = (x: Rec, source: string): RefEntry => ({
	id: String(x.id),
	name: String(x.name ?? x.id),
	description: typeof x.description === 'string' ? x.description : undefined,
	source
});

export interface RefGroup {
	label: string;
	entries: RefEntry[];
}

/** How often each tag ID is used by features in the pack. */
export function tagUsage(files: PackFiles): Map<string, number> {
	const counts = new Map<string, number>();
	for (const [file, data] of Object.entries(files)) {
		const kind = fileKind(file);
		if (!Array.isArray(data) || !(kind.startsWith('npc_') || kind === 'npc_features_v2')) continue;
		for (const item of data as Rec[]) {
			for (const t of (Array.isArray(item?.tags) ? item.tags : []) as Rec[]) {
				if (typeof t?.id === 'string') counts.set(t.id, (counts.get(t.id) ?? 0) + 1);
			}
		}
	}
	return counts;
}

export function tagGroups(files: PackFiles, external: ExternalRefs): RefGroup[] {
	const pack = Array.isArray(files['tags.json'])
		? (files['tags.json'] as Rec[]).filter((t) => t?.id).map((t) => entry(t, 'pack'))
		: [];
	const usage = tagUsage(files);
	const all = [...pack, ...external.tags, ...coreTags.filter((t) => !t.hidden)];
	const byId = new Map(all.map((t) => [t.id, t]));
	const used = [...usage.entries()]
		.sort((a, b) => b[1] - a[1])
		.slice(0, 12)
		.map(([id]) => byId.get(id))
		.filter((t): t is RefEntry => !!t);
	const groups: RefGroup[] = [
		{ label: 'Used in this pack', entries: used },
		{ label: 'Pack tags', entries: pack },
		...[...new Set(external.tags.map((t) => t.source))].map((source) => ({
			label: source,
			entries: external.tags.filter((t) => t.source === source)
		})),
		{ label: 'Core tags', entries: coreTags.filter((t) => !t.hidden) }
	];
	return groups.filter((g) => g.entries.length);
}

export function templateGroups(
	files: PackFiles,
	external: ExternalRefs,
	except?: string
): RefGroup[] {
	const pack = Object.entries(files).flatMap(([file, data]) =>
		fileKind(file) === 'npc_template_collection' && Array.isArray(data)
			? (data as Rec[]).filter((x) => x?.template && x.id !== except).map((x) => entry(x, 'pack'))
			: []
	);
	return [
		{ label: 'Pack templates', entries: pack },
		{ label: 'Dependencies', entries: external.templates },
		{ label: 'Core templates', entries: coreNpcTemplates }
	].filter((g) => g.entries.length);
}

export function statusGroups(files: PackFiles): RefGroup[] {
	const pack = Array.isArray(files['statuses.json'])
		? (files['statuses.json'] as Rec[]).filter((s) => s?.id).map((s) => entry(s, 'pack'))
		: [];
	return [
		{ label: 'Pack statuses', entries: pack },
		{ label: 'Core statuses and conditions', entries: coreStatuses }
	].filter((g) => g.entries.length);
}

/** Tag names use `{VAL}` where the value goes. */
export const takesValue = (t: RefEntry | undefined) => !!t && /\{VAL\}/.test(t.name);
export const tagLabel = (t: RefEntry | undefined, id: string, val?: unknown) => {
	if (!t) return id;
	const v = Array.isArray(val) ? val.join('/') : val === undefined ? 'X' : String(val);
	return t.name.replace(/\{VAL\}/g, v);
};
