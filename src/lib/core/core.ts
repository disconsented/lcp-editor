/**
 * Reference data that packs point at but do not define: core tags and statuses
 * from @massif/lancer-data, and core NPC IDs from the Comp/Con locale files.
 */
import coreTagsRaw from '@massif/lancer-data/lib/tags.json';
import coreStatusesRaw from '@massif/lancer-data/lib/statuses.json';
import coreNpcRaw from './core-npc.json';

export interface RefEntry {
	id: string;
	name: string;
	description?: string;
	/** `core`, `pack`, or the name of a dependency pack. */
	source: string;
	hidden?: boolean;
}

type RawTag = { id: string; name: string; description: string; hidden?: boolean };
type RawStatus = { id: string; name: string; effects: string; type: string };

export const coreTags: RefEntry[] = (coreTagsRaw as RawTag[]).map((t) => ({
	id: t.id,
	name: t.name,
	description: t.description,
	hidden: t.hidden,
	source: 'core'
}));

export const coreStatuses: RefEntry[] = (coreStatusesRaw as RawStatus[]).map((s) => ({
	id: s.id,
	name: s.name,
	description: `${s.type}. ${s.effects}`,
	source: 'core'
}));

const coreNpc = coreNpcRaw as { id: string; name: string }[];
const byPrefix = (prefix: string): RefEntry[] =>
	coreNpc.filter((x) => x.id.startsWith(prefix)).map((x) => ({ ...x, source: 'core' }));

export const coreNpcClasses = byPrefix('npcc_');
export const coreNpcTemplates = byPrefix('npct_');
export const coreNpcFeatures = byPrefix('npcf_');

/** Every core ID, for collision checks. */
export const coreIds: Map<string, RefEntry> = new Map(
	[...coreTags, ...coreStatuses, ...coreNpcClasses, ...coreNpcTemplates, ...coreNpcFeatures].map(
		(e) => [e.id, e]
	)
);
