import { error, json } from '@sveltejs/kit';
import { unpackLcp } from '#lib/lcp/zip.ts';
import { broadcast, getPack } from '#lib/server/state.ts';
import type { RequestHandler } from './$types';

/** Replaces the pack folder with the contents of an uploaded .lcp. */
export const POST: RequestHandler = async ({ request }) => {
	const pack = await getPack();
	const { files, errors } = unpackLcp(new Uint8Array(await request.arrayBuffer()));
	if (!Object.keys(files).length) error(400, 'no JSON files in the upload');
	await pack.replaceAll(files);
	broadcast({ type: 'reload' });
	return json({ errors });
};
