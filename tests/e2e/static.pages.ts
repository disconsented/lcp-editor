import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { packLcp, unpackLcp } from '../../src/lib/lcp/zip';
import { loadFixture } from '../../src/lib/testing/fixtures';

test('keeps a pack in the browser: import, edit, reload, export, clear', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('dialog', (d) => void d.accept());

	await page.goto('./#manifest');
	await expect(page.getByText('This pack has no lcp_manifest.json')).toBeVisible();

	await page.locator('input[type=file]').setInputFiles({
		name: 'fixture.lcp',
		mimeType: 'application/zip',
		buffer: Buffer.from(packLcp(await loadFixture('v2-classic')))
	});
	await page.getByRole('button', { name: 'Convert pack to V3' }).click();
	await expect(page.getByRole('button', { name: 'Convert pack to V3' })).toBeHidden();

	const name = page.getByLabel('Name', { exact: true });
	await name.fill('Kept in browser');
	await expect(page.getByText('in browser', { exact: true })).toBeVisible();
	await page.waitForTimeout(600); // Longer than the save delay.
	await page.reload();
	await expect(name).toHaveValue('Kept in browser');

	const started = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Export V3' }).click();
	const download = await started;
	const { files } = unpackLcp(new Uint8Array(await readFile(await download.path())));
	expect(files['lcp_manifest.json']).toMatchObject({ name: 'Kept in browser' });

	await page.getByRole('button', { name: 'New pack' }).click();
	await expect(page.getByText('This pack has no lcp_manifest.json')).toBeVisible();
	expect(errors).toEqual([]);
});

test('works without the core data hosts', async ({ page }) => {
	await page.route(/cdn\.jsdelivr\.net|raw\.githubusercontent\.com/, (r) => r.abort());
	await page.goto('./#templates');
	await expect(page.getByText('no core data')).toBeVisible();
	await page.getByPlaceholder('Name of a new template').fill('Offline');
	await page.getByRole('button', { name: 'Create' }).click();
	await expect(page.getByRole('button', { name: /Offline/ }).first()).toBeVisible();
});
