import { expect, test } from '@playwright/test';
import { unpackLcp } from '../../src/lib/lcp/zip';
import { open, readPackFile, resetPack, writePackFile } from './helpers';

type Rec = Record<string, unknown>;

test.beforeEach(async ({ request }) => {
	await resetPack(request, 'v3');
});

test('shows changes made on disk without a reload', async ({ page }) => {
	await open(page, '#templates:npct_vtp_veteran.json');
	await expect(page.getByRole('button', { name: /Sidearm/ }).first()).toBeVisible();

	const data = (await readPackFile('npct_vtp_veteran.json')) as Rec[];
	data[2] = { ...data[2], name: 'Holdout Pistol' };
	await writePackFile('npct_vtp_veteran.json', data);

	await expect(page.getByRole('button', { name: /Holdout Pistol/ }).first()).toBeVisible();
	await expect(page.getByText('Updated from disk')).toBeVisible();
});

test('keeps the last good data while a file on disk is broken', async ({ page }) => {
	await open(page, '#issues');
	const { writeFile } = await import('node:fs/promises');
	const { packPath } = await import('./helpers');
	await writeFile(packPath('tags.json'), '[{"id": ');
	await expect(page.getByText('tags.json is not valid JSON', { exact: false })).toBeVisible();
	await writePackFile('tags.json', [{ id: 'vtp_tg_marked', name: 'Marked', description: 'x' }]);
	await expect(page.getByText('is not valid JSON')).toHaveCount(0);
});

test('writes edits to disk', async ({ page }) => {
	await open(page, '#templates:npct_vtp_veteran.json:1');
	const effect = page.getByLabel('Effect', { exact: true });
	await effect.fill('Rewritten effect.');
	await expect
		.poll(async () => ((await readPackFile('npct_vtp_veteran.json')) as Rec[])[1].effect)
		.toBe('Rewritten effect.');
});

test('a new template gets IDs from names, and a rename moves file and features', async ({
	page
}) => {
	await open(page, '#templates');
	await page.getByPlaceholder('Name of a new template').fill('Night Stalker');
	await page.getByRole('button', { name: 'Create' }).click();
	await page.getByRole('button', { name: '+ trait' }).click();
	const name = page.getByLabel('Name', { exact: true });
	await name.fill('Shadow Step');
	await expect
		.poll(async () =>
			((await readPackFile('npct_vtp_night_stalker.json')) as Rec[] | undefined)?.map((x) => x.id)
		)
		.toEqual(['npct_vtp_night_stalker', 'npcf_vtp_night_stalker_shadow_step']);

	await page.getByLabel('Template name').fill('Day Stalker');
	await expect
		.poll(async () =>
			((await readPackFile('npct_vtp_day_stalker.json')) as Rec[] | undefined)?.map((x) => x.id)
		)
		.toEqual(['npct_vtp_day_stalker', 'npcf_vtp_day_stalker_shadow_step']);
	await expect(page).toHaveURL(/npct_vtp_day_stalker\.json/);
});

test('typing a rename key by key leaves one file behind', async ({ page }) => {
	await open(page, '#templates');
	await page.getByPlaceholder('Name of a new template').fill('Guard');
	await page.getByRole('button', { name: 'Create' }).click();
	await page.getByRole('button', { name: '+ system' }).click();
	const name = page.getByLabel('Template name');
	await name.fill('');
	await name.pressSequentially('Old Guard', { delay: 30 });
	await expect(name).toBeFocused();
	const { readdir } = await import('node:fs/promises');
	const { E2E_PACK } = await import('../../playwright.config');
	await expect
		.poll(async () => (await readdir(E2E_PACK)).filter((f) => f.startsWith('npct_')).sort())
		.toEqual(['npct_vtp_old_guard.json', 'npct_vtp_veteran.json']);
	const data = (await readPackFile('npct_vtp_old_guard.json')) as Rec[];
	expect(data.map((x) => x.id)).toEqual(['npct_vtp_old_guard', 'npcf_vtp_old_guard_new_feature']);
});

test('the tag picker lists every tag without typing', async ({ page }) => {
	await open(page, '#classes:npcc_vtp_sniper.json:1');
	await page.getByRole('button', { name: '+ Tags' }).click();
	// Pack tags, core tags and tags already in use are all on screen at once.
	await expect(page.getByRole('button', { name: 'Marked' }).first()).toBeVisible();
	await expect(page.getByRole('button', { name: 'Recharge X+' })).toBeVisible();
	await page.getByRole('button', { name: 'Recharge X+' }).click();
	await expect
		.poll(async () => ((await readPackFile('npcc_vtp_sniper.json')) as Rec[])[1].tags)
		.toEqual([{ id: 'tg_ordnance' }, { id: 'tg_loading' }, { id: 'tg_recharge', val: 1 }]);
});

test('undo reverts an edit on disk', async ({ page }) => {
	await open(page, '#templates:npct_vtp_veteran.json:1');
	await page.getByLabel('Effect', { exact: true }).fill('Temporary');
	await expect
		.poll(async () => ((await readPackFile('npct_vtp_veteran.json')) as Rec[])[1].effect)
		.toBe('Temporary');
	await page.getByTitle('Undo (Ctrl+Z)').click();
	await expect
		.poll(async () => ((await readPackFile('npct_vtp_veteran.json')) as Rec[])[1].effect)
		.toBe('+1 Accuracy on the first attack each round.');
});

test('converts a V2 pack to V3 in place', async ({ page, request }) => {
	await resetPack(request, 'v2-classic');
	await open(page, '#templates');
	await page.getByRole('button', { name: 'Convert folder to V3' }).click();
	await expect(page.getByRole('button', { name: /Grunt/ }).first()).toBeVisible();
	const grunt = (await readPackFile('npct_ctp_npct_grunt.json')) as Rec[];
	expect(grunt[0]).toMatchObject({ id: 'ctp_npct_grunt', template: true });
});

test('exports V2 for Foundry', async ({ request }) => {
	const res = await request.get('/api/export?format=v2');
	expect(res.headers()['content-disposition']).toContain('_v2.lcp');
	const { files } = unpackLcp(new Uint8Array(await res.body()));
	expect(Object.keys(files).sort()).toEqual([
		'lcp_manifest.json',
		'npc_classes.json',
		'npc_features.json',
		'npc_templates.json',
		'tags.json'
	]);
});
