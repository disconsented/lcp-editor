import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { APIRequestContext, Page } from '@playwright/test';
import { packLcp } from '../../src/lib/lcp/zip';
import { loadFixture } from '../../src/lib/testing/fixtures';
import type { PackFiles } from '../../src/lib/model/types';
import { E2E_PACK } from '../../playwright.config';

export const packPath = (file: string) => join(E2E_PACK, file);

/** Reads a pack file, or returns undefined while it does not exist yet. */
export async function readPackFile(file: string): Promise<unknown> {
	try {
		return JSON.parse(await readFile(packPath(file), 'utf8'));
	} catch {
		return undefined;
	}
}

export async function writePackFile(file: string, data: unknown) {
	await writeFile(packPath(file), JSON.stringify(data, null, 2));
}

/** Replaces the pack folder with a fixture (or given files) through the import endpoint. */
export async function resetPack(request: APIRequestContext, fixture: string | PackFiles) {
	const files = typeof fixture === 'string' ? loadFixture(fixture) : fixture;
	const res = await request.post('/api/import', { data: Buffer.from(packLcp(files)) });
	if (!res.ok()) throw new Error(await res.text());
}

/** Opens the editor and waits for the live connection. */
export async function open(page: Page, hash = '') {
	await page.goto(`/${hash}`);
	await page.getByText('live', { exact: true }).waitFor();
}
