// Builds src/lib/core/core-npc.json: the IDs and names of core NPC classes,
// templates and features. Core NPC data is not public, but the Comp/Con
// locale files key every string by ID. Run with `npm run gen:core`.
import { writeFileSync } from 'node:fs';

const SOURCE =
	'https://raw.githubusercontent.com/massif-press/compcon-locales/master/content/lancer-npc-data/en.json';

const strings = (await (await fetch(SOURCE)).json()) as Record<string, string>;
const out: { id: string; name: string }[] = [];
for (const [key, value] of Object.entries(strings)) {
	const m = /^((?:npcc|npct|npcf)_[^.]+)\.name$/.exec(key);
	if (m) out.push({ id: m[1], name: value });
}
out.sort((a, b) => a.id.localeCompare(b.id));
writeFileSync('src/lib/core/core-npc.json', JSON.stringify(out, null, '\t') + '\n');
console.log(`wrote ${out.length} core NPC records from ${SOURCE}`);
