import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { test } from './fixtures';
import { djangoShell } from './seed';

const { Given, When, Then, After } = createBdd(test);

// "I open the directories page" and "I open this site's directory page" live in
// directory-owner-entry.steps.ts, "I look at the directory page" in
// directory-home-json-ld.steps.ts.

type Page = import('@playwright/test').Page;

/** What the worker site's directory had before the scenario, for After to put back. */
const ctx: { host?: string; cardAddress?: string; listNavigation?: boolean } = {};

const CARD = '[data-testid="entry-card"]';

/** Sets the worker site's directory setting; djangoShell clears the cache. Returns what it had. */
async function setCards(host: string, cardAddress: string, listNavigation: boolean) {
	const out = await djangoShell(`
from django.contrib.sites.models import Site
from directory.models import Setting
setting = Setting.objects.get(directory__site=Site.objects.get(domain="${host}"))
print("WAS", setting.card_address, int(setting.list_navigation))
setting.card_address = "${cardAddress}"
setting.list_navigation = ${listNavigation ? 'True' : 'False'}
setting.save()
`);
	const [, was, navigation] = out.trim().split('\n').pop()!.split(' ');
	return { cardAddress: was, listNavigation: navigation === '1' };
}

async function show(baseURL: string, cardAddress: string) {
	const host = new URL(baseURL).hostname;
	const was = await setCards(host, cardAddress, false);
	if (!ctx.host) Object.assign(ctx, { host, ...was });
}

After(async () => {
	if (!ctx.host) return;
	await setCards(ctx.host, ctx.cardAddress!, ctx.listNavigation!);
	ctx.host = undefined;
});

Given("this site's directory shows a link on its cards", async ({ baseURL }) => {
	await show(baseURL, 'link');
});

Given("this site's directory shows the full address on its cards", async ({ baseURL }) => {
	await show(baseURL, 'address');
});

/** A choice is saved at once; a refusal would say so in an alert. */
async function choose(page: Page, name: string) {
	const radio = page.getByRole('radio', { name });
	// Enabled only once hydrated: before that a click changes the radio
	// natively and nothing is saved.
	await expect(radio).toBeEnabled();
	const saved = page.waitForResponse(
		(r) => r.request().method() === 'POST' && r.url().includes('/_app/remote/')
	);
	await radio.click();
	await saved;
	await expect(radio).toBeChecked();
	await expect(page.getByRole('alert')).toHaveCount(0);
}

When('I choose the full address for the cards', async ({ page }) => {
	await choose(page, 'Adresse complète');
});

When('I choose the link for the cards', async ({ page }) => {
	await choose(page, 'Lien vers le lieu');
});

const switchForMaps = (page: Page) => page.getByRole('switch', { name: /boutons de carte/ });

Then('the switch for the map buttons is offered', async ({ page }) => {
	await expect(switchForMaps(page)).toBeVisible();
});

Then('the switch for the map buttons is not offered', async ({ page }) => {
	await expect(page.getByRole('radio', { name: 'Lien vers le lieu' })).toBeChecked();
	await expect(switchForMaps(page)).toHaveCount(0);
});

// A link to the facility's page, which a card has only when it does not show the address.
const FACILITY_LINK = 'a[href*="/sites/"]';

Then('the cards link to the place', async ({ page }) => {
	const card = page.locator(CARD).first();
	await expect(card).toBeVisible({ timeout: 15_000 });
	await expect(card.locator(FACILITY_LINK)).toHaveCount(1);
	await expect(card.locator('ul.list')).toHaveCount(0);
});

Then('the cards show the address', async ({ page }) => {
	const card = page.locator(CARD).first();
	await expect(card).toBeVisible({ timeout: 15_000 });
	await expect(card.locator('ul.list')).toBeVisible();
	await expect(card.locator(FACILITY_LINK)).toHaveCount(0);
});
