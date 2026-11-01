/** Tiered values: one value for all tiers, or one per tier. */

export type Cell = string | number | (string | number)[];
export type TierValue = Cell | Cell[];

const token = (t: string): string | number => {
	const n = Number(t);
	return t !== '' && Number.isFinite(n) ? n : t;
};

/** One tier's text: `2`, `1d6+2`, or `1|2` for a choice (NPC size). */
export function parseCell(text: string): Cell | undefined {
	const parts = text
		.split('|')
		.map((t) => t.trim())
		.filter(Boolean)
		.map(token);
	if (parts.length === 0) return undefined;
	return parts.length === 1 ? parts[0] : parts;
}

export function formatCell(cell: unknown): string {
	if (cell === undefined || cell === null) return '';
	return Array.isArray(cell) ? cell.join('|') : String(cell);
}

export function formatTiers(value: unknown): string {
	if (value === undefined || value === null) return '';
	return Array.isArray(value) ? value.map(formatCell).join('/') : String(value);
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
		.map((t) => parseCell(t) as Cell);
	if (parts.length === 0) return undefined;
	if (parts.length === 1) return opts.tiered ? [parts[0], parts[0], parts[0]] : parts[0];
	if (parts.length === 2) return [parts[0], parts[1], parts[1]];
	return parts.slice(0, 3);
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** A value is per-tier when it is a list whose tiers differ. */
export function isPerTier(value: unknown): value is Cell[] {
	return Array.isArray(value) && value.length > 1 && value.some((v) => !same(v, value[0]));
}

/** The value for each tier, repeating a flat value. */
export function tierCells(value: unknown): (Cell | undefined)[] {
	if (Array.isArray(value)) {
		const cells = value.slice(0, 3) as Cell[];
		while (cells.length < 3) cells.push(cells[cells.length - 1]);
		return cells;
	}
	const v = value === null ? undefined : (value as Cell | undefined);
	return [v, v, v];
}
