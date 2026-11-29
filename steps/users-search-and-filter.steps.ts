import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { test } from './fixtures';

const { When, Then } = createBdd(test);

// "I am signed in with the role ...", "I open {string}" and "I browse on a phone" are defined in
// common.steps.ts, invitees-admin-only.steps.ts and invitees-order.steps.ts.

const rows = (page: import('@playwright/test').Page) => page.locator('main .card');

// The list is rendered in the browser (ssr = false): the first row says the page is up.
When('I search the users for {string}', async ({ page }, term: string) => {
	await expect(rows(page).first()).toBeVisible({ timeout: 8_000 });
	const search = page.getByRole('searchbox');
	// Filled until the list reacts: a value typed before hydration reaches no handler.
	await expect(async () => {
		await search.fill(term);
		await expect(search).toHaveValue(term);
		await expect(page.getByTestId('users-count')).toContainText('sur', { timeout: 1_000 });
	}).toPass({ timeout: 8_000 });
});

When('I filter the users by the role {string}', async ({ page }, label: string) => {
	await expect(rows(page).first()).toBeVisible({ timeout: 8_000 });
	const button = page
		.getByRole('group', { name: 'Filtrer par rôle' })
		.getByRole('button', { name: new RegExp(`^${label}`) });
	// Clicked until it is pressed: a click before hydration does nothing.
	await expect(async () => {
		await button.click();
		await expect(button).toHaveAttribute('aria-pressed', 'true', { timeout: 1_000 });
	}).toPass({ timeout: 8_000 });
});

Then('the list shows {string}', async ({ page }, text: string) => {
	await expect(page.locator('main').getByText(text, { exact: false }).first()).toBeVisible({
		timeout: 8_000
	});
});

Then('the list does not show {string}', async ({ page }, text: string) => {
	await expect(page.locator('main').getByText(text, { exact: false })).toHaveCount(0);
});

Then('no user is listed', async ({ page }) => {
	await expect(page.getByTestId('users-no-result')).toBeVisible({ timeout: 8_000 });
	await expect(rows(page)).toHaveCount(0);
});

Then('the address names the role {string}', async ({ page }, role: string) => {
	await expect(page).toHaveURL(new RegExp(`[?&]role=${role}(&|$)`));
});

When('I switch on the export to Listmonk', async ({ page }) => {
	await expect(rows(page).first()).toBeVisible({ timeout: 8_000 });
	const select = page.getByText(/sélectionné\(s\)/);
	await expect(async () => {
		await page.getByText('Exporter vers Listmonk').click();
		await expect(select).toBeVisible({ timeout: 1_000 });
	}).toPass({ timeout: 8_000 });
});

const rowOf = (page: import('@playwright/test').Page, email: string) =>
	page.getByTestId('user-card').filter({ hasText: email });

Then(
	'the row of {string} is one link, named after the user',
	async ({ page }, email: string) => {
		const links = rowOf(page, email).getByRole('link');
		await expect(links).toHaveCount(1, { timeout: 8_000 });
		await expect(links).toHaveAttribute('href', /\/web\/users\/[^/]+$/);
		// Named by the person, not by an icon: e2e-staff's name is either their address or
		// "E2E Staff", depending on how the site's test users were seeded.
		await expect(links).toHaveAccessibleName(/e2e.?staff/i);
	}
);

// The address, not the name: the name is the link itself, and the point is that the rest of
// the row opens the user too.
// With the mouse, where the address is: locator.click() refuses an element covered by another,
// and the link is meant to cover it.
When('I click the address {string} in the list', async ({ page }, email: string) => {
	const address = rowOf(page, email).getByText(email, { exact: true }).last();
	await expect(address).toBeVisible({ timeout: 8_000 });
	const box = (await address.boundingBox())!;
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
});

// Where the chevron is: drawn over the row on a phone, it must not swallow the click.
When('I click the end of the row of {string}', async ({ page }, email: string) => {
	const row = rowOf(page, email);
	await expect(row).toBeVisible({ timeout: 8_000 });
	const box = (await row.boundingBox())!;
	await page.mouse.click(box.x + box.width - 20, box.y + box.height / 2);
});

Then('the page of {string} opens', async ({ page }, email: string) => {
	await expect(page).toHaveURL(/\/web\/users\/[^/?]+$/, { timeout: 8_000 });
	await expect(page.getByTestId('user-card').getByText(email).first()).toBeVisible();
});

Then('the row of {string} is no longer picked', async ({ page }, email: string) => {
	const checkbox = page
		.locator('label')
		.filter({ has: rowOf(page, email) })
		.getByRole('checkbox');
	await expect(checkbox).not.toBeChecked();
});

Then('I am still on the list of users', async ({ page }) => {
	await expect(page).toHaveURL(/\/web\/users(\?.*)?$/);
});

// "{selected} / {total} sélectionné(s)", against the "{shown} sur {total}" above the list.
Then('the export selection counts exactly the users shown', async ({ page }) => {
	const shown = Number(
		(await page.getByTestId('users-count').innerText()).match(/(\d+)\s+sur/)?.[1]
	);
	expect(shown, 'no filter is on: the count above the list has no "sur"').toBeGreaterThan(0);
	await expect(page.getByText(`${shown} / ${shown} sélectionné(s)`)).toBeVisible();
});
