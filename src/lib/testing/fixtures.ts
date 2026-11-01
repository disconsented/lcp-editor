import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { PackFiles } from '../model/types';

export const fixtureDir = (name: string) => resolve('tests/fixtures', name);

export function loadFixture(name: string): PackFiles {
	const dir = fixtureDir(name);
	const files: PackFiles = {};
	for (const file of readdirSync(dir)) {
		if (file.endsWith('.json')) files[file] = JSON.parse(readFileSync(join(dir, file), 'utf8'));
	}
	return files;
}
