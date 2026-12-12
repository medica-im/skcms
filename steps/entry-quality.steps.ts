import { createBdd } from 'playwright-bdd';
import { test, expect } from './fixtures';
import { api } from './api';
import { ctx } from './entry-effector-type-edit.steps';

const { Given, When, Then, After } = createBdd(test);

// The person, the facility and the entry, signing in, edit mode and the description widget are
// the creation-flow, type-edit and description steps' (the feature carries their tags).

/** The worker site's own directory, and what its quality box was set to: put back after the scenario. */
let directory: { uid: string; before: string } | undefined;

Given('the directory shows the quality box to {string}', async ({ baseURL }, level: string) => {
	const listed = (await (await api(baseURL, 'superuser', 'GET', '/directories')).json()) as {
		uid: string;
		main: boolean;
		quality_box: string;
	}[];
	const main = listed.find((d) => d.main);
	if (!main) throw new Error('this site has no main directory');
	directory = { uid: main.uid, before: main.quality_box };
	const response = await api(baseURL, 'superuser', 'PATCH', `/directories/${main.uid}`, { quality_box: level });
	if (!response.ok) throw new Error(`PATCH /directories/${main.uid} -> ${response.status}`);
});

After(async ({ baseURL }) => {
	if (!directory) return;
	await api(baseURL, 'superuser', 'PATCH', `/directories/${directory.uid}`, { quality_box: directory.before });
	directory = undefined;
});

const box = (page: import('@playwright/test').Page) => page.getByTestId('entry-quality');

Then('the quality box says {string}', async ({ page }, text: string) => {
	await expect(box(page)).toContainText(text, { timeout: 15_000 });
});

Then('the quality box no longer says {string}', async ({ page }, text: string) => {
	await expect(box(page)).not.toContainText(text, { timeout: 15_000 });
});

Then('there is no quality box', async ({ page }) => {
	await expect(box(page)).toHaveCount(0);
});

When('I look at that entry without editing', async ({ page }) => {
	await page.goto(`/e/${ctx.slug}`, { waitUntil: 'networkidle' });
	await expect(page.getByRole('switch').first()).toBeVisible({ timeout: 8_000 });
});

When('I open the quality report', async ({ page }) => {
	await page.goto('/web/quality', { waitUntil: 'networkidle' });
});

Then('the report lists that entry under {string}', async ({ page }, rule: string) => {
	const card = page.getByRole('listitem').filter({ hasText: rule }).first();
	await expect(card).toBeVisible({ timeout: 15_000 });
	await expect(card.locator(`a[href$="/e/${ctx.slug}"]`)).toHaveCount(1);
});
