import { json } from '@sveltejs/kit';
import { getDeps, getPack } from '#lib/server/state.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	const pack = await getPack();
	const deps = await getDeps();
	return json({ dir: pack.dir, files: pack.files, errors: pack.errors, deps });
};
