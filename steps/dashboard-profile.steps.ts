import { createBdd } from 'playwright-bdd';
import { test, expect } from './fixtures';
import { createSessionCookie, sessionCookieName } from '../tests/fixtures/session';

const { Given, When, Then, After } = createBdd(test);

const own: { name?: string; siteOffered: boolean } = { siteOffered: false };
let googleName = '';

async function api(baseURL: string, role: 'administrator' | 'staff', method: string, path: string, body?: unknown) {
	const origin = new URL(baseURL).origin;
	const response = await fetch(`${origin}/api/v2${path}`, {
		method,
		headers: {
			Accept: 'application/json',
			'Content-Type': 'application/json',
			Cookie: `${sessionCookieName(origin)}=${await createSessionCookie(role, origin)}`
		},
		body: body === undefined ? undefined : JSON.stringify(body)
	});
	return { status: response.status, json: await response.json().catch(() => null) };
}

After(async ({ baseURL }) => {
	if (own.name !== undefined) await api(baseURL, 'staff', 'PATCH', '/users/me', { name: own.name });
	if (own.siteOffered) await api(baseURL, 'administrator', 'PATCH', '/site-settings', { user_inbox: false });
	own.name = undefined;
	own.siteOffered = false;
});

Given('the site offers direct messages', async ({ baseURL }) => {
	own.siteOffered = true;
	await api(baseURL, 'administrator', 'PATCH', '/site-settings', { user_inbox: true });
});

When(
	'I open my dashboard on a screen of {int} by {int} pixels',
	async ({ page }, width: number, height: number) => {
		await page.setViewportSize({ width, height });
		await page.goto('/dashboard');
		await expect(page.getByTestId('profile-header')).toBeVisible({ timeout: 8_000 });
		googleName = await page.getByTestId('provider-name').innerText();
	}
);

Then('the link to the messaging is on the first screen', async ({ page }) => {
	const link = page.getByTestId('messaging-link');
	await expect(link).toBeVisible();
	const box = (await link.boundingBox())!;
	const height = page.viewportSize()!.height;
	expect(box.y + box.height).toBeLessThanOrEqual(height);
});

Then('the Google panel shows my Google name and email', async ({ page }) => {
	const panel = page.getByTestId('provider-panel');
	await expect(panel.getByTestId('provider-name')).not.toBeEmpty();
	await expect(panel.getByTestId('provider-email')).toContainText('@');
});

Then('the site panel shows my display name and my role', async ({ page }) => {
	const panel = page.getByTestId('site-panel');
	await expect(panel.getByRole('textbox')).not.toHaveValue('');
	await expect(panel.getByTestId('site-role')).not.toBeEmpty();
});

When('I change my display name to {string}', async ({ page, baseURL }, name: string) => {
	own.name = (await api(baseURL, 'staff', 'GET', '/users/me')).json.name;
	await page.getByTestId('site-panel').getByRole('textbox').fill(name);
	await page.getByRole('button', { name: 'Enregistrer le nom' }).click();
	await expect(page.getByText('Nom enregistré.')).toBeVisible({ timeout: 15_000 });
});

Then('my dashboard shows the display name {string}', async ({ page }, name: string) => {
	await expect(page.getByTestId('profile-name')).toHaveText(name, { timeout: 15_000 });
});

Then('the Google panel still shows my Google name', async ({ page }) => {
	await expect(page.getByTestId('provider-name')).toHaveText(googleName);
});

Then('my dashboard does not say direct messages are off', async ({ page }) => {
	await expect(page.getByTestId('messaging-settings-shortcut')).toBeVisible({ timeout: 15_000 });
	await expect(page.getByTestId('messaging-summary-direct-off')).toHaveCount(0);
});

Then('my dashboard says direct messages are off', async ({ page }) => {
	await expect(page.getByTestId('messaging-summary-direct-off')).toBeVisible({ timeout: 15_000 });
});

Then('my dashboard leads to my messaging settings', async ({ page }) => {
	await page.getByTestId('messaging-settings-shortcut').click();
	await expect(page.getByTestId('personal-settings')).toBeVisible();
});
