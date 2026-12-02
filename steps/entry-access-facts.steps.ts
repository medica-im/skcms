import { createBdd } from 'playwright-bdd';
import { test, expect } from './fixtures';
import { ctx } from './entry-effector-type-edit.steps';

const { When, Then } = createBdd(test);

// The person, the facility and the entry, signing in and edit mode are the
// creation-flow and type-edit steps' (the feature carries their tags).

When('I say the entry is free: {string}', async ({ page }, answer: string) => {
	const dialog = page.getByTestId('entry-access-dialog');
	await expect(async () => {
		await page.getByTestId('entry-access-edit').click();
		await expect(dialog).toBeVisible({ timeout: 2_000 });
	}).toPass({ timeout: 20_000 });
	await dialog
		.getByRole('group', { name: 'Gratuit' })
		.getByRole('radio', { name: answer, exact: true })
		.check();
	await dialog.getByTestId('entry-access-save').click();
	await expect(dialog).toBeHidden({ timeout: 15_000 });
});

const fact = (page: import('@playwright/test').Page, text: string) =>
	page.getByRole('region', { name: 'Accès' }).getByRole('listitem').filter({ hasText: text });

Then('the page shows the fact {string}', async ({ page }, text: string) => {
	await page.reload({ waitUntil: 'networkidle' });
	await expect(fact(page, text)).toBeVisible();
});

Then('the page shows no fact {string}', async ({ page }, text: string) => {
	await page.reload({ waitUntil: 'networkidle' });
	await expect(fact(page, text)).toHaveCount(0);
});

Then("the directory's list says that entry is free", async ({ baseURL }) => {
	const response = await fetch(`${new URL(baseURL).origin}/api/v2/entries`);
	expect(response.ok, `GET /api/v2/entries -> ${response.status}`).toBe(true);
	const entries = (await response.json()) as { entrySlug?: string; free?: boolean | null }[];
	const row = entries.find((e) => e.entrySlug === ctx.slug);
	expect(row, `no row for ${ctx.slug} in the directory's list`).toBeTruthy();
	expect(row!.free).toBe(true);
});
