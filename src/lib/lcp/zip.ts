/** Reads and writes `.lcp` files, which are zip archives of JSON files. */
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { formatJson, parseJson } from '../model/json';
import type { PackFiles } from '../model/types';

export interface UnpackResult {
	files: PackFiles;
	/** Entries that are not valid JSON, with the parse error. */
	errors: { file: string; error: string }[];
}

export function unpackLcp(data: Uint8Array): UnpackResult {
	const entries = unzipSync(data);
	const files: PackFiles = {};
	const errors: UnpackResult['errors'] = [];
	for (const [path, bytes] of Object.entries(entries)) {
		if (path.endsWith('/')) continue;
		// Comp/Con reads entries by bare name. Some tools zip a top-level folder.
		const name = path.split('/').pop()!;
		if (!name.endsWith('.json')) continue;
		const parsed = parseJson(strFromU8(bytes));
		if (parsed.ok) files[name] = parsed.data;
		else errors.push({ file: name, error: parsed.error });
	}
	return { files, errors };
}

export function packLcp(files: PackFiles): Uint8Array {
	const entries: Record<string, Uint8Array> = {};
	for (const [name, data] of Object.entries(files)) entries[name] = strToU8(formatJson(data));
	return zipSync(entries, { level: 6 });
}

/** `name_1.2.3.lcp`, as Comp/Con names its exports. */
export function lcpFileName(manifest: unknown): string {
	const m = (manifest ?? {}) as { name?: string; version?: string };
	const name = (m.name ?? 'pack')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
	return `${name || 'pack'}_${m.version ?? '0'}.lcp`;
}
