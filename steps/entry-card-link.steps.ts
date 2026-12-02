import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { test, directoryPath } from './fixtures';
import { cloneEntry, removeClonedEntry, seedPhone, clearApiCache, type ClonedEntry } from './seed';

const { Given, When, Then, After } = createBdd(test);

// "I browse on a phone" is defined in invitees-order.steps.ts.

type Page = import('@playwright/test').Page;

const ctx: { clone?: ClonedEntry } = {};

After(async () => {
	if (!ctx.clone) return;
	const { uid } = ctx.clone;
	ctx.clone = undefined;
	await removeClonedEntry(uid);
});

// A clone of the entry seed_worker_sites.py plants as `-entry-0`, so the scenario owns what it
// reads. The phone is seeded: no entry of the e2e dataset has one.
Given('an entry of my own with a phone number is in the address book', async ({ baseURL }) => {
	const response = await fetch(`${new URL(baseURL).origin}/api/v2/entries`);
	expect(response.ok, `GET /api/v2/entries -> ${response.status}`).toBe(true);
	const entries = (await response.json()) as {
		uid?: string;
		entrySlug?: string;
		active?: boolean;
	}[];
	const source = entries.find((e) => e.active && e.entrySlug?.endsWith('-entry-0'));
	expect(source, 'no -entry-0 on this site: re-run seed_worker_sites.py').toBeTruthy();
	ctx.clone = await cloneEntry({ sourceUid: source!.uid! });
	await seedPhone({ entryUid: ctx.clone.uid });
	await clearApiCache();
});

const card = (page: Page) =>
	page.locator(`[data-testid="entry-card"][data-entry-uid="${ctx.clone!.uid}"]`);

When('I open the address book', async ({ page, baseURL }) => {
	await page.goto(await directoryPath(baseURL), { waitUntil: 'domcontentloaded' });
	// The list is filled in the browser: the card is there once the entries have arrived.
	await expect(card(page)).toBeVisible({ timeout: 15_000 });
});

Then('the card of that entry has one link to the entry, named after it', async ({ page }) => {
	const links = card(page).locator(`a[href$="/e/${ctx.clone!.slug}"]`);
	await expect(links).toHaveCount(1);
	const name = (await card(page).getByRole('heading', { level: 3 }).innerText()).trim();
	expect(name, 'the card has no name').not.toBe('');
	await expect(links).toHaveAccessibleName(name);
});

Then('the card of that entry still links to its phone number and its facility', async ({ page }) => {
	await expect(card(page).locator('a[href^="tel:"]')).toHaveCount(1);
	await expect(card(page).locator('a[href*="/sites/"]')).toHaveCount(1);
});

// With the mouse, where the type is: locator.click() refuses an element covered by another, and
// the link is meant to cover it.
When('I click the type of that entry in its card', async ({ page }) => {
	const type = card(page).getByRole('heading', { level: 4 });
	await expect(type).toBeVisible();
	// The mouse does not scroll: a card below the fold would be clicked at a point off the screen.
	await type.scrollIntoViewIfNeeded();
	const box = (await type.boundingBox())!;
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
});

// Under the facility link and clear of the phone numbers, so nothing but the card is there.
When("I click the bottom right corner of that entry's card", async ({ page }) => {
	await card(page).scrollIntoViewIfNeeded();
	const box = (await card(page).boundingBox())!;
	await page.mouse.click(box.x + box.width - 12, box.y + box.height - 12);
});

When("I click the phone number in that entry's card", async ({ page }) => {
	await card(page).locator('a[href^="tel:"]').click();
});

When("I click the facility in that entry's card", async ({ page }) => {
	await card(page).locator('a[href*="/sites/"]').click();
});

When(
	'I reach the link of that entry with the keyboard and press Enter',
	async ({ page }) => {
		const href = new RegExp(`/e/${ctx.clone!.slug}$`);
		let reached = false;
		for (let i = 0; i < 300 && !reached; i++) {
			await page.keyboard.press('Tab');
			const active = await page.evaluate(() => document.activeElement?.getAttribute('href') ?? '');
			reached = href.test(active);
		}
		expect(reached, "Tab never reached the entry's link").toBe(true);
		await page.keyboard.press('Enter');
	}
);

Then("that entry's page opens", async ({ page }) => {
	await expect(page).toHaveURL(new RegExp(`/e/${ctx.clone!.slug}$`), { timeout: 8_000 });
});

// The card's own click handler navigates a moment after the control's: the page is given that
// long to leave before it is called stayed.
Then('I am still on the address book', async ({ page, baseURL }) => {
	await expect(page.waitForURL(/\/e\//, { timeout: 1_500 })).rejects.toThrow();
	const directory = (await directoryPath(baseURL)).replace(/\/$/, '');
	await expect(page).toHaveURL((url) => url.pathname.replace(/\/$/, '') === directory);
});

Then("the facility's page opens", async ({ page }) => {
	await expect(page).toHaveURL(/\/sites\//, { timeout: 8_000 });
	await expect(page.waitForURL(/\/e\//, { timeout: 1_500 })).rejects.toThrow();
});
