import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PackDir, type PackEvent } from './packdir';

let dir: string;
let pack: PackDir;
const events: PackEvent[] = [];

const until = async (check: () => boolean, ms = 3000) => {
	const end = Date.now() + ms;
	while (!check()) {
		if (Date.now() > end) throw new Error('timed out');
		await new Promise((r) => setTimeout(r, 20));
	}
};

beforeEach(async () => {
	dir = await mkdtemp(join(tmpdir(), 'lcp-'));
	await writeFile(join(dir, 'tags.json'), '[\n\t{ "id": "tg_a" }\n]\n');
	await writeFile(join(dir, 'notes.txt'), 'not json');
	pack = await PackDir.open(dir);
	events.length = 0;
	pack.on('event', (e) => events.push(e));
	await pack.watch();
});

afterEach(async () => {
	await pack.close();
	await rm(dir, { recursive: true, force: true });
});

describe('PackDir', () => {
	it('reads only JSON files', () => {
		expect(pack.files).toEqual({ 'tags.json': [{ id: 'tg_a' }] });
	});

	it('reports changes made by others', async () => {
		await writeFile(join(dir, 'tags.json'), '[{"id":"tg_b"}]');
		await until(() => events.length > 0);
		expect(events).toEqual([{ type: 'file', file: 'tags.json', data: [{ id: 'tg_b' }] }]);
		expect(pack.files['tags.json']).toEqual([{ id: 'tg_b' }]);
	});

	it('keeps the last good data when a file has a syntax error', async () => {
		await writeFile(join(dir, 'tags.json'), '[{"id":');
		await until(() => events.length > 0);
		expect(events[0]).toMatchObject({ type: 'error', file: 'tags.json' });
		expect(pack.files['tags.json']).toEqual([{ id: 'tg_a' }]);
	});

	it('does not echo its own writes, and keeps the file indent', async () => {
		await pack.write('tags.json', [{ id: 'tg_c' }]);
		await pack.write('tags.json', [{ id: 'tg_d' }]);
		await new Promise((r) => setTimeout(r, 300));
		expect(events).toEqual([]);
		expect(await readFile(join(dir, 'tags.json'), 'utf8')).toBe(
			'[\n\t{\n\t\t"id": "tg_d"\n\t}\n]\n'
		);
	});

	it('reports new and removed files', async () => {
		await writeFile(join(dir, 'sitreps.json'), '[]');
		await until(() => events.length > 0);
		await rm(join(dir, 'sitreps.json'));
		await until(() => events.length > 1);
		expect(events).toEqual([
			{ type: 'file', file: 'sitreps.json', data: [] },
			{ type: 'remove', file: 'sitreps.json' }
		]);
	});

	it('refuses paths outside the folder', async () => {
		await expect(pack.write('../x.json', [])).rejects.toThrow('bad file name');
	});
});
