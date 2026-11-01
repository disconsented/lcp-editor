import { json } from '@sveltejs/kit';
import { v2ToV3 } from '#lib/convert/convert.ts';
import { broadcast, getPack } from '#lib/server/state.ts';
import type { RequestHandler } from './$types';

/** Converts the V2 NPC files in the pack folder to V3 collections, in place. */
export const POST: RequestHandler = async () => {
	const pack = await getPack();
	const { files, warnings } = v2ToV3(pack.files);
	await pack.replaceAll(files);
	broadcast({ type: 'reload' });
	return json({ warnings });
};
