import { readFile } from 'node:fs/promises';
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
	await page.getByRole('button', { name: 'Convert pack to V3' }).click();
	await expect(page.getByRole('button', { name: /Grunt/ }).first()).toBeVisible();
	const grunt = (await readPackFile('npct_ctp_npct_grunt.json')) as Rec[];
	expect(grunt[0]).toMatchObject({ id: 'ctp_npct_grunt', template: true });
});

test('exports V2 for Foundry', async ({ page }) => {
	await open(page, '#manifest');
	const started = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Export V2' }).click();
	const download = await started;
	expect(download.suggestedFilename()).toContain('_v2.lcp');
	const { files } = unpackLcp(new Uint8Array(await readFile(await download.path())));
	expect(Object.keys(files).sort()).toEqual([
		'lcp_manifest.json',
		'npc_classes.json',
		'npc_features.json',
		'npc_templates.json',
		'tags.json'
	]);
});

const sniper = async () => ((await readPackFile('npcc_vtp_sniper.json')) as Rec[])[1];

test('formats effect text as the HTML Comp/Con and Foundry render', async ({ page }) => {
	await open(page, '#classes:npcc_vtp_sniper.json:1');
	const effect = page.getByLabel('Effect', { exact: true });
	await effect.click();
	await page.keyboard.type('Deals ');
	await page.keyboard.press('ControlOrMeta+b');
	await page.keyboard.type('2');
	await page.keyboard.press('ControlOrMeta+b');
	await page.keyboard.press('Enter');
	await page
		.getByRole('toolbar', { name: 'Effect formatting' })
		.getByRole('button', { name: 'HORUS', exact: true })
		.click();
	await page.keyboard.type('glitch');
	await expect
		.poll(async () => (await sniper()).effect)
		.toBe('Deals <b>2</b><br><code class="horus">glitch</code>');
});

test('dropdowns list every option and also take custom values', async ({ page }) => {
	await open(page, '#classes:npcc_vtp_sniper.json:1');
	const weapon = page.getByRole('combobox', { name: 'Weapon' });
	await weapon.click();
	await page.getByRole('option', { name: 'Cannon' }).click();
	await expect.poll(async () => (await sniper()).weapon_type).toBe('Heavy Cannon');
	await weapon.fill('Spinal Lance');
	await expect.poll(async () => (await sniper()).weapon_type).toBe('Heavy Spinal Lance');
});

test('tiered values switch between flat and per tier', async ({ page }) => {
	await open(page, '#classes:npcc_vtp_sniper.json:1');
	const bonus = page.getByLabel('Attack bonus', { exact: true }).first();
	await bonus.fill('2');
	await expect.poll(async () => (await sniper()).attack_bonus).toBe(2);
	await page.getByRole('button', { name: 'Attack bonus per tier' }).click();
	await page.getByLabel('Attack bonus tier 3').fill('4');
	await expect.poll(async () => (await sniper()).attack_bonus).toEqual([2, 2, 4]);
	await page.getByLabel('Accuracy', { exact: true }).first().fill('1/2/3');
	await page.getByLabel('Accuracy', { exact: true }).first().blur();
	await expect(page.getByLabel('Accuracy tier 2')).toHaveValue('2');
	await expect.poll(async () => (await sniper()).accuracy).toEqual([1, 2, 3]);
});

test('actions and bonuses are edited as forms', async ({ page }) => {
	await open(page, '#classes:npcc_vtp_sniper.json:2');
	await page.getByRole('button', { name: '+ Actions' }).click();
	await page.getByRole('combobox', { name: 'Activation' }).fill('Reaction');
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: '+ Status', exact: true }).click();
	await page.getByRole('combobox', { name: 'Status' }).fill('lock_on');
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: '+ Bonuses' }).click();
	await page.getByRole('radio', { name: 'Replace' }).click();

	const spot = async () => ((await readPackFile('npcc_vtp_sniper.json')) as Rec[])[2];
	await expect
		.poll(async () => (await spot()).actions)
		.toEqual([
			{
				name: 'New action',
				activation: 'Reaction',
				detail: '',
				add_status: [{ id: 'lock_on', target: 'enemy' }]
			}
		]);
	await expect
		.poll(async () => (await spot()).bonuses)
		.toEqual([{ id: 'hp', val: 1, replace: true }]);
});

test('on hit and on crit default to structured effects', async ({ page }) => {
	await open(page, '#classes:npcc_vtp_sniper.json:1');
	const onHit = page.getByRole('group', { name: 'On hit' });
	const condition = onHit.getByLabel('Condition');

	await expect.poll(async () => (await sniper()).on_hit).toBeUndefined();
	await condition.pressSequentially('while Exposed');
	await expect(condition).toBeFocused();
	await expect
		.poll(async () => (await sniper()).on_hit)
		.toEqual({ detail: '', condition: 'while Exposed' });

	await condition.fill('');
	await expect.poll(async () => (await sniper()).on_hit).toBeUndefined();
	await expect(condition).toBeVisible();

	await onHit.getByRole('button', { name: 'Use plain text' }).click();
	const text = page.getByRole('textbox', { name: 'On hit' });
	await text.click();
	await page.keyboard.type('Slide 2');
	await expect.poll(async () => (await sniper()).on_hit).toBe('Slide 2');
	await page.keyboard.press('Control+A');
	await page.keyboard.press('Backspace');
	await expect.poll(async () => (await sniper()).on_hit).toBeUndefined();
	await expect(text).toBeFocused();

	await page.getByRole('button', { name: 'Make structured effect' }).click();
	await expect(condition).toBeVisible();
	await expect.poll(async () => (await sniper()).on_hit).toBeUndefined();
});

test('existing plain text on hit stays plain until converted', async ({ page }) => {
	const features = (await readPackFile('npcc_vtp_sniper.json')) as Rec[];
	features[1].on_hit = 'Target is Prone.';
	await writePackFile('npcc_vtp_sniper.json', features);
	await open(page, '#classes:npcc_vtp_sniper.json:1');
	await page.getByRole('button', { name: 'Make structured effect' }).click();
	await expect.poll(async () => (await sniper()).on_hit).toEqual({ detail: 'Target is Prone.' });
});
