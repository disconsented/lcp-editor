import { error } from '@sveltejs/kit';
import { v3ToV2 } from '#lib/convert/convert.ts';
import { lcpFileName, packLcp } from '#lib/lcp/zip.ts';
import { getPack } from '#lib/server/state.ts';
import type { RequestHandler } from './$types';

/** Downloads the pack as an .lcp. `?format=v2` converts the NPC data for Foundry. */
export const GET: RequestHandler = async ({ url }) => {
	const pack = await getPack();
	const format = url.searchParams.get('format') ?? 'v3';
	if (format !== 'v3' && format !== 'v2') error(400, 'format must be v2 or v3');
	const files = format === 'v2' ? v3ToV2(pack.files).files : pack.files;
	const name = lcpFileName(files['lcp_manifest.json']).replace(
		/\.lcp$/,
		format === 'v2' ? '_v2.lcp' : '.lcp'
	);
	return new Response(new Uint8Array(packLcp(files)), {
		headers: {
			'content-type': 'application/zip',
			'content-disposition': `attachment; filename="${name}"`
		}
	});
};
