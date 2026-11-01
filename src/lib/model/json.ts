/** Returns a copy of `obj` with `first` keys at the front, in that order. Other keys keep their order. */
export function orderKeys<T extends object>(obj: T, first: string[]): T {
	const out: Record<string, unknown> = {};
	const src = obj as Record<string, unknown>;
	for (const key of first) if (key in src) out[key] = src[key];
	for (const [key, value] of Object.entries(src)) if (!(key in out)) out[key] = value;
	return out as T;
}

export type Indent = string;

/** Finds the indent unit of a JSON text, so a rewrite keeps the author's style. */
export function detectIndent(text: string): Indent {
	const match = /^[ \t]+(?=["{[\]}\d-])/m.exec(text);
	if (!match) return '  ';
	const unit = match[0];
	return unit.startsWith('\t') ? '\t' : unit;
}

export function formatJson(data: unknown, indent: Indent = '  '): string {
	return JSON.stringify(data, null, indent) + '\n';
}

export function parseJson(
	text: string
): { ok: true; data: unknown } | { ok: false; error: string } {
	try {
		// Some packs are saved with a byte order mark.
		return { ok: true, data: JSON.parse(text.replace(/^\uFEFF/, '')) };
	} catch (e) {
		return { ok: false, error: (e as Error).message };
	}
}

/** Order-insensitive deep equality for JSON values. */
export function jsonEqual(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return false;
	if (Array.isArray(a) !== Array.isArray(b)) return false;
	if (Array.isArray(a)) {
		const bb = b as unknown[];
		return a.length === bb.length && a.every((v, i) => jsonEqual(v, bb[i]));
	}
	const ao = a as Record<string, unknown>;
	const bo = b as Record<string, unknown>;
	const keys = Object.keys(ao).filter((k) => ao[k] !== undefined);
	const bkeys = Object.keys(bo).filter((k) => bo[k] !== undefined);
	return keys.length === bkeys.length && keys.every((k) => jsonEqual(ao[k], bo[k]));
}
