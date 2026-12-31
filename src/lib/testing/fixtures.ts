import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { PackFiles } from '../model/types';

export const fixtureDir = (name: string) => resolve('tests/fixtures', name);

/** `dustgrave` is cloned by `npm run fixtures`. It also holds player content, which the editor does not cover. */
const DUSTGRAVE = ['environments', 'lcp_manifest', 'npc_features', 'npc_templates'];

export function loadFixture(name: string): PackFiles {
	const upstream = name === 'dustgrave';
	const dir = fixtureDir(upstream ? 'dustgrave/lib' : name);
	const names = upstream ? DUSTGRAVE.map((n) => `${n}.json`) : readdirSync(dir);
	const files: PackFiles = {};
	for (const file of names) {
		if (file.endsWith('.json')) files[file] = JSON.parse(readFileSync(join(dir, file), 'utf8'));
	}
	return files;
}
