/**
 * Whole-pack checks: schema errors per file, plus the cross-file problems a
 * schema cannot see (duplicate IDs, references to IDs that do not exist).
 */
import { coreIds, coreNpcTemplates, coreTags, hasCore, type RefEntry } from '../core/core';
import { collectIds } from '../ids/ids';
import { detectNpcFormat } from '../convert/convert';
import { validateFile, type Issue } from '../schema/validate';
import { fileKind, isCollectionKind, isV2NpcKind } from './files';
import type { PackFiles } from './types';

export type { Issue };

/** IDs that other packs (dependencies) define. */
export interface ExternalRefs {
	tags: RefEntry[];
	templates: RefEntry[];
	ids: Set<string>;
}

const noRefs: ExternalRefs = { tags: [], templates: [], ids: new Set() };

type Rec = Record<string, unknown>;

export function checkPack(files: PackFiles, external: ExternalRefs = noRefs): Issue[] {
	const issues: Issue[] = [];
	for (const [file, data] of Object.entries(files)) {
		// V2 files only matter as Foundry output, which the converter writes. The
		// old V2 schema requires fields Foundry does not need, so skip it here.
		if (isV2NpcKind(fileKind(file))) continue;
		issues.push(...validateFile(file, data));
	}

	const format = detectNpcFormat(files);
	if (format === 'v2' || format === 'mixed') {
		issues.push({
			file: 'npc_features.json' in files ? 'npc_features.json' : '',
			path: '',
			message:
				format === 'v2'
					? 'NPC data uses the V2 layout. Convert it to V3 to edit it here.'
					: 'NPC data mixes the V2 and V3 layouts. Convert it to V3.',
			severity: 'warning'
		});
	}

	const ids = collectIds(files);
	for (const [id, places] of ids) {
		if (places.length > 1) {
			for (const p of places) {
				issues.push({
					file: p.file,
					path: `${p.path}/id`,
					message: `ID "${id}" is used ${places.length} times`,
					severity: 'error'
				});
			}
		}
		const core = coreIds.get(id);
		if (core) {
			issues.push({
				file: places[0].file,
				path: `${places[0].path}/id`,
				message: `ID "${id}" is also core ${core.name}; the pack will replace or clash with it`,
				severity: 'warning'
			});
		}
	}

	const tagIds = new Set([
		...coreTags.map((t) => t.id),
		...external.tags.map((t) => t.id),
		...(Array.isArray(files['tags.json']) ? (files['tags.json'] as Rec[]).map((t) => t.id) : [])
	]);
	const templateIds = new Set([
		...coreNpcTemplates.map((t) => t.id),
		...external.templates.map((t) => t.id),
		...Object.entries(files).flatMap(([file, data]) =>
			fileKind(file) === 'npc_template_collection' && Array.isArray(data)
				? (data as Rec[]).filter((x) => x?.template).map((x) => x.id)
				: fileKind(file) === 'npc_templates_v2' && Array.isArray(data)
					? (data as Rec[]).map((x) => x?.id)
					: []
		)
	]);
	for (const [file, data] of Object.entries(files)) {
		const kind = fileKind(file);
		if (!Array.isArray(data) || !(isCollectionKind(kind) || kind === 'npc_features_v2')) continue;
		data.forEach((item: Rec, i) => {
			const tags = Array.isArray(item?.tags) ? (item.tags as Rec[]) : [];
			tags.forEach((t, j) => {
				// Without core data, a core tag looks the same as an unknown one.
				if (
					hasCore() &&
					typeof t?.id === 'string' &&
					!tagIds.has(t.id) &&
					!external.ids.has(t.id)
				) {
					issues.push({
						file,
						path: `/${i}/tags/${j}/id`,
						message: `unknown tag "${t.id}"`,
						severity: 'warning'
					});
				}
			});
			const prohibited = Array.isArray(item?.prohibitTemplates) ? item.prohibitTemplates : [];
			prohibited.forEach((id: unknown, j: number) => {
				if (hasCore() && typeof id === 'string' && !templateIds.has(id)) {
					issues.push({
						file,
						path: `/${i}/prohibitTemplates/${j}`,
						message: `unknown template "${id}"`,
						severity: 'warning'
					});
				}
			});
		});
	}
	return issues;
}
