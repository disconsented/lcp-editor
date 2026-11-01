/** Everything the author can jump to, for the nav and the command palette. */
import { fileKind, isCollectionKind, listFile, listKinds, MANIFEST } from '../model/files';
import type { PackFiles } from '../model/types';
import type { View } from './selection.svelte';

type Rec = Record<string, unknown>;

export interface CollectionEntry {
	file: string;
	kind: 'class' | 'template';
	name: string;
	id: string;
	headIndex: number;
	features: { index: number; name: string; id: string; type: string; base: boolean }[];
}

export function collections(files: PackFiles): CollectionEntry[] {
	const out: CollectionEntry[] = [];
	for (const [file, data] of Object.entries(files)) {
		const kind = fileKind(file);
		if (!isCollectionKind(kind) || !Array.isArray(data)) continue;
		const isClass = kind === 'npc_class_collection';
		const items = data as Rec[];
		const headIndex = items.findIndex((x) => x && (isClass ? x.role : x.template));
		const head = items[headIndex];
		out.push({
			file,
			kind: isClass ? 'class' : 'template',
			name: String(head?.name ?? file),
			id: String(head?.id ?? ''),
			headIndex,
			features: items.flatMap((f, index) =>
				index === headIndex
					? []
					: [
							{
								index,
								name: String(f?.name ?? ''),
								id: String(f?.id ?? ''),
								type: String(f?.type ?? ''),
								base: !!f?.base
							}
						]
			)
		});
	}
	return out.sort((a, b) => a.name.localeCompare(b.name));
}

const handled = new Set<string>([MANIFEST, ...Object.values(listFile)]);

/** Files with no dedicated editor. */
export const otherFiles = (files: PackFiles) =>
	Object.keys(files)
		.filter((f) => !handled.has(f) && !isCollectionKind(fileKind(f)))
		.sort();

export interface Jump {
	label: string;
	detail: string;
	view: View;
}

export function jumps(files: PackFiles): Jump[] {
	const out: Jump[] = [{ label: 'Pack settings', detail: MANIFEST, view: { section: 'manifest' } }];
	for (const c of collections(files)) {
		const section = c.kind === 'class' ? 'classes' : 'templates';
		out.push({ label: c.name, detail: `${c.kind} · ${c.id}`, view: { section, file: c.file } });
		for (const f of c.features) {
			out.push({
				label: f.name,
				detail: `${f.type} in ${c.name} · ${f.id}`,
				view: { section, file: c.file, index: f.index }
			});
		}
	}
	for (const kind of listKinds) {
		const items = files[listFile[kind]];
		if (!Array.isArray(items)) continue;
		(items as Rec[]).forEach((x, index) =>
			out.push({
				label: String(x?.name ?? ''),
				detail: `${kind} · ${x?.id ?? ''}`,
				view: { section: kind, file: listFile[kind], index }
			})
		);
	}
	for (const file of otherFiles(files)) {
		out.push({ label: file, detail: 'file', view: { section: 'file', file } });
	}
	return out;
}
