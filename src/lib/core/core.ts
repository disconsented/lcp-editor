/**
 * Reference data that packs point at but do not define: core tags, statuses and
 * NPC IDs. It is Massif Press content, so this repository and the built site do
 * not hold it. It is fetched from Massif's own published copies.
 */
export interface RefEntry {
	id: string;
	name: string;
	description?: string;
	/** `core`, `pack`, or the name of a dependency pack. */
	source: string;
	hidden?: boolean;
}

const LANCER_DATA = 'https://cdn.jsdelivr.net/npm/@massif/lancer-data@4/lib';
/** Core NPC data is not public, but the Comp/Con locale file keys every name by ID. */
const NPC_LOCALE =
	'https://raw.githubusercontent.com/massif-press/compcon-locales/master/content/lancer-npc-data/en.json';
const TIMEOUT = 5000;

type RawTag = { id: string; name: string; description: string; hidden?: boolean };
type RawStatus = { id: string; name: string; effects: string; type: string };

// These are empty until `loadCore` resolves to true. It fills them in place.
export const coreTags: RefEntry[] = [];
export const coreStatuses: RefEntry[] = [];
export const coreNpcTemplates: RefEntry[] = [];
/** Every core ID, for collision checks. */
export const coreIds = new Map<string, RefEntry>();

let loaded = false;
let loading: Promise<boolean> | undefined;

export const hasCore = () => loaded;

async function load(get: typeof fetch): Promise<boolean> {
	const json = async <T>(url: string): Promise<T> => {
		const res = await get(url, { signal: AbortSignal.timeout(TIMEOUT) });
		if (!res.ok) throw new Error(`${res.status} from ${url}`);
		return (await res.json()) as T;
	};
	try {
		const [tags, statuses, strings] = await Promise.all([
			json<RawTag[]>(`${LANCER_DATA}/tags.json`),
			json<RawStatus[]>(`${LANCER_DATA}/statuses.json`),
			json<Record<string, string>>(NPC_LOCALE)
		]);
		const npcs: RefEntry[] = [];
		for (const [key, name] of Object.entries(strings)) {
			const id = /^((?:npcc|npct|npcf)_[^.]+)\.name$/.exec(key)?.[1];
			if (id) npcs.push({ id, name, source: 'core' });
		}
		npcs.sort((a, b) => a.id.localeCompare(b.id));

		coreTags.push(
			...tags.map(({ id, name, description, hidden }) => ({
				id,
				name,
				description,
				hidden,
				source: 'core'
			}))
		);
		coreStatuses.push(
			...statuses.map((s) => ({
				id: s.id,
				name: s.name,
				description: `${s.type}. ${s.effects}`,
				source: 'core'
			}))
		);
		coreNpcTemplates.push(...npcs.filter((x) => x.id.startsWith('npct_')));
		for (const e of [...coreTags, ...coreStatuses, ...npcs]) coreIds.set(e.id, e);
		loaded = true;
	} catch (e) {
		console.warn('Core Lancer data is not available:', e);
	}
	return loaded;
}

/** Fetches the core data once. A failed attempt can be tried again. */
export function loadCore(get: typeof fetch = fetch): Promise<boolean> {
	loading ??= load(get).then((ok) => {
		if (!ok) loading = undefined;
		return ok;
	});
	return loading;
}
