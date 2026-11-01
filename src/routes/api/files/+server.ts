import { error, json } from '@sveltejs/kit';
import { broadcast, getPack } from '#lib/server/state.ts';
import type { RequestHandler } from './$types';

export interface Batch {
	write?: Record<string, unknown>;
	remove?: string[];
}

/** Writes and removes files in one request. The `x-client` header names the sending tab. */
export const POST: RequestHandler = async ({ request }) => {
	const pack = await getPack();
	const body = (await request.json()) as Batch;
	const origin = request.headers.get('x-client') ?? undefined;
	try {
		for (const file of body.remove ?? []) {
			await pack.remove(file);
			broadcast({ type: 'remove', file, origin });
		}
		for (const [file, data] of Object.entries(body.write ?? {})) {
			await pack.write(file, data);
			broadcast({ type: 'file', file, data, origin });
		}
	} catch (e) {
		error(400, (e as Error).message);
	}
	return json({ ok: true });
};
