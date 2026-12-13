import { createBdd } from 'playwright-bdd';
import { test, expect } from './fixtures';

const { Given, When, Then } = createBdd(test);

// "I browse on a phone" lives in invitees-order.steps.ts, "I open {string}" in invitees-admin-only.steps.ts.

const button = (page: import('@playwright/test').Page) => page.getByTestId('menu-button').locator('visible=true');
const menu = (page: import('@playwright/test').Page) => page.getByTestId('mobile-menu');

// Pressed until the menu shows: a tap before hydration reaches no handler.
When('I open the phone menu', async ({ page }) => {
	await expect(async () => {
		await button(page).click();
		await expect(menu(page)).toBeVisible({ timeout: 2_000 });
	}).toPass({ timeout: 20_000 });
	await expect(button(page)).toHaveAttribute('aria-expanded', 'true');
});

When('I press the menu button again', async ({ page }) => {
	await button(page).click();
});

Then("the menu's first row starts below the app bar", async ({ page }) => {
	const bar = await page.locator('#shell-header').boundingBox();
	const first = await menu(page).getByRole('link').first().boundingBox();
	expect(bar, 'the app bar').toBeTruthy();
	expect(first, "the menu's first link").toBeTruthy();
	expect(first!.y).toBeGreaterThanOrEqual(bar!.y + bar!.height - 1);
});

Then('the phone menu is closed', async ({ page }) => {
	await expect(menu(page)).toHaveCount(0);
	await expect(button(page)).toHaveAttribute('aria-expanded', 'false');
});

Given('the screen is {int} px wide', async ({ page }, width: number) => {
	await page.setViewportSize({ width, height: 740 });
});

// A control is 44px tall (the touch minimum) and the bar pads 8px above and below: one row is
// at most that, plus a little for the shadow's rounding. Two rows of text are well past it.
Then('the app bar is one row', async ({ page }) => {
	await expect(page.getByTestId('menu-button').locator('visible=true')).toBeVisible();
	const bar = await page.locator('#shell-header').boundingBox();
	expect(bar!.height).toBeLessThanOrEqual(64);
});

Then('the site name is on one line', async ({ page }) => {
	const name = page.getByTestId('app-bar-title').locator('visible=true');
	await expect(name).toBeVisible();
	const box = await name.boundingBox();
	expect(box!.height).toBeLessThanOrEqual(32);
});

When('I open the account menu', async ({ page }) => {
	const account = page.getByTestId('user-menu').locator('visible=true');
	await expect(async () => {
		await account.click();
		await expect(page.getByTestId('account-menu').locator('visible=true')).toBeVisible({ timeout: 2_000 });
	}).toPass({ timeout: 20_000 });
});

Then('the account menu offers to sign out', async ({ page }) => {
	await expect(page.getByTestId('account-menu').getByRole('button', { name: /se déconnecter/i })).toBeVisible();
});

Then('the account menu offers {string}', async ({ page }, entry: string) => {
	await expect(page.getByTestId('account-menu').getByRole('link', { name: entry })).toBeVisible();
});

Then('the account menu offers the contact form settings', async ({ page }) => {
	await expect(page.getByTestId('account-menu').getByTestId('messaging-settings-link')).toBeVisible();
});

Then('the account menu does not offer the contact form settings', async ({ page }) => {
	await expect(page.getByTestId('account-menu').getByTestId('messaging-settings-link')).toHaveCount(0);
});

Then('the account menu does not offer {string}', async ({ page }, entry: string) => {
	await expect(page.getByTestId('account-menu').getByRole('link', { name: entry })).toHaveCount(0);
});

When('I open the settings menu', async ({ page }) => {
	const settings = page.getByTestId('settings-menu').locator('visible=true');
	await expect(async () => {
		await settings.click();
		await expect(page.getByTestId('settings-popup').locator('visible=true')).toBeVisible({ timeout: 2_000 });
	}).toPass({ timeout: 20_000 });
});

Then('the settings menu has the groups {string}, {string} and {string}', async ({ page }, a: string, b: string, c: string) => {
	for (const title of [a, b, c]) {
		await expect(page.getByTestId('settings-popup').getByRole('heading', { name: title })).toBeVisible();
	}
});

Then('the settings menu offers {string}', async ({ page }, entry: string) => {
	await expect(page.getByTestId('settings-popup').getByRole('link', { name: entry })).toBeVisible();
});

Then('the settings menu offers the contact form settings', async ({ page }) => {
	await expect(page.getByTestId('settings-popup').getByTestId('messaging-settings-link')).toBeVisible();
});

Then('the settings menu does not offer {string}', async ({ page }, entry: string) => {
	await expect(page.getByTestId('settings-popup').getByRole('link', { name: entry })).toHaveCount(0);
});

Then('there is no settings menu', async ({ page }) => {
	await expect(page.getByTestId('user-menu').locator('visible=true')).toBeVisible();
	await expect(page.getByTestId('settings-menu')).toHaveCount(0);
});

// The icon's own box is centred in its button's, to the pixel: an icon sitting on the text
// baseline of an inline span was a few pixels off, and with no label beside it that shows.
Then('the icons of the app bar are centred in their buttons', async ({ page }) => {
	// Whichever of them this visitor has: the theme button for everyone, then the settings and
	// account buttons signed in, or the sign-in button signed out.
	await expect(page.getByTestId('theme-button').locator('visible=true')).toBeVisible();
	for (const id of ['theme-button', 'settings-menu', 'user-menu', 'signin-button']) {
		const button = page.getByTestId(id).locator('visible=true');
		if ((await button.count()) === 0) continue;
		const outer = (await button.boundingBox())!;
		const icon = (await button.locator('svg').locator('visible=true').first().boundingBox())!;
		expect(Math.abs(outer.x + outer.width / 2 - (icon.x + icon.width / 2)), `${id} horizontally`).toBeLessThanOrEqual(1);
		expect(Math.abs(outer.y + outer.height / 2 - (icon.y + icon.height / 2)), `${id} vertically`).toBeLessThanOrEqual(1);
	}
});

// Everything the menu offers to press: a link, a category tile (a label), a button.
const choices = (page: import('@playwright/test').Page) =>
	menu(page).locator('a, label, button').locator('visible=true');

let noted = 0;

When('I note the choices of the phone menu', async ({ page }) => {
	await expect(choices(page).first()).toBeVisible();
	noted = await choices(page).count();
	expect(noted, 'the menu offers something').toBeGreaterThan(0);
});

When('the screen becomes {int} px wide', async ({ page }, width: number) => {
	await page.setViewportSize({ width, height: 740 });
});

Then('the phone menu offers as many choices as noted', async ({ page }) => {
	await expect(choices(page).first()).toBeVisible();
	expect(await choices(page).count()).toBe(noted);
});

const nameInBar = async (page: import('@playwright/test').Page) => {
	const name = page.getByTestId('app-bar-title').locator('visible=true');
	await expect(name).toBeVisible();
	return (await name.innerText()).trim();
};

let notedName = '';

When('I note the name in the app bar', async ({ page }) => {
	notedName = await nameInBar(page);
	expect(notedName.length).toBeGreaterThan(0);
});

Then('the name in the app bar is not shorter than noted', async ({ page }) => {
	const wide = await nameInBar(page);
	expect(wide.length, `"${wide}" from 2xl, "${notedName}" below it`).toBeGreaterThanOrEqual(notedName.length);
});
