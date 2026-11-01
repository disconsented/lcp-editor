/** Text form of tiered values: `2/3/4` for per-tier, `2` for all tiers. */

export type TierValue = string | number | (string | number)[];

const token = (t: string): string | number => {
	const n = Number(t);
	return t !== '' && Number.isFinite(n) ? n : t;
};

export function formatTiers(value: unknown): string {
	if (value === undefined || value === null) return '';
	if (Array.isArray(value))
		return value.map((v) => (Array.isArray(v) ? v.join('|') : String(v))).join('/');
	return String(value);
}

/**
 * Parses `2/3/4`, `2 3 4`, `2,3,4` or `2`. Non-numeric tokens (dice such as
 * `1d6+2`) stay strings. With `tiered`, one value is written as three.
 */
export function parseTiers(text: string, opts: { tiered?: boolean } = {}): TierValue | undefined {
	const parts = text
		.trim()
		.split(/\s*[/,]\s*|\s+/)
		.filter(Boolean)
		.map(token);
	if (parts.length === 0) return undefined;
	if (parts.length === 1) return opts.tiered ? [parts[0], parts[0], parts[0]] : parts[0];
	if (parts.length === 2) return [parts[0], parts[1], parts[1]];
	return parts.slice(0, 3);
}
