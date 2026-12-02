import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { test, basePathOf } from './fixtures';
import { djangoShell, seedPhone } from './seed';
import { ctx } from './entry-page-head.steps';

const { Given, Then } = createBdd(test);

// The entry, its page and its removal are entry-page-head's steps.

/** Every role but the anonymous visitor's and the registered user's. */
const STAFF_AND_ABOVE = ['staff', 'administrator', 'superuser'];

export type LinkedData = Record<string, unknown>;

export async function structuredData(page: Page): Promise<LinkedData> {
	const blocks = page.locator('script[type="application/ld+json"]');
	await expect(blocks, 'one block of structured data').toHaveCount(1);
	return JSON.parse((await blocks.first().textContent()) ?? '') as LinkedData;
}

Given(
	'that entry has the number {string} open to everyone and the number {string} for staff only',
	async ({}, open: string, staffOnly: string) => {
		await seedPhone({ entryUid: ctx.clone!.uid, phone: open });
		await seedPhone({ entryUid: ctx.clone!.uid, phone: staffOnly, roles: STAFF_AND_ABOVE });
	}
);

Given("that entry's description is {string}", async ({}, text: string) => {
	await djangoShell(`
from neomodel import db

db.cypher_query(
    "MATCH (e:Entry {uid: $uid}) SET e.description = $text",
    {"uid": ${JSON.stringify(ctx.clone!.uid)}, "text": ${JSON.stringify(text)}},
)
print("DESCRIPTION_SET")
`);
});

Then('its structured data names the entry and its page', async ({ page, baseURL }) => {
	const data = await structuredData(page);
	const address = `${new URL(baseURL).origin}${basePathOf(baseURL)}/e/${ctx.clone!.slug}`;
	expect(data['@context']).toBe('https://schema.org');
	expect(data.name).toBe(ctx.clone!.name);
	expect(data.url).toBe(address);
	expect(data['@id']).toBe(`${address}#entry`);
});

Then('its structured data gives the phone {string}', async ({ page }, phone: string) => {
	const { telephone } = await structuredData(page);
	expect([telephone].flat()).toContain(phone);
});

Then('its structured data does not contain {string}', async ({ page }, text: string) => {
	await structuredData(page);
	const source = await page.locator('script[type="application/ld+json"]').first().textContent();
	expect(source).not.toContain(text);
});

Then('its structured data gives the description {string}', async ({ page }, text: string) => {
	expect((await structuredData(page)).description).toBe(text);
});

Then('nothing written in the description ran', async ({ page }) => {
	expect(await page.evaluate(() => (window as unknown as { injected?: boolean }).injected)).toBeUndefined();
});

Then('the page has exactly one meta description', async ({ page }) => {
	await expect(page.locator('meta[name="description"]')).toHaveCount(1);
});
