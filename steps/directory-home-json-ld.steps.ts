import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { test, directoryPath } from './fixtures';
import { structuredData } from './entry-page-json-ld.steps';

const { When, Then } = createBdd(test);

// An entry's card, wherever the directory is, carries this test id (entry-card-link.feature).
const CARD = '[data-testid="entry-card"]';

const response: { status?: number } = {};

When('I look at the directory page', async ({ page, baseURL }) => {
	const answer = await page.goto(await directoryPath(baseURL), { waitUntil: 'domcontentloaded' });
	response.status = answer?.status();
});

When('I look at the directory page with the filter {string}', async ({ page, baseURL }, filter: string) => {
	const answer = await page.goto(`${await directoryPath(baseURL)}${filter}`, {
		waitUntil: 'domcontentloaded'
	});
	response.status = answer?.status();
});

Then(
	'its structured data is a page of the directory published by an organization',
	async ({ page }) => {
		const graph = (await structuredData(page))['@graph'] as Record<string, unknown>[];
		const [directory, organization] = graph;
		const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
		expect(directory['@type']).toBe('CollectionPage');
		expect(directory.url).toBe(canonical);
		expect(organization['@type']).toBe('Organization');
		expect(organization.name).toEqual(expect.any(String));
		expect(directory.publisher).toEqual({ '@id': organization['@id'] });
	}
);

Then('its structured data lists no entry', async ({ page }) => {
	const source = (await page.locator('script[type="application/ld+json"]').first().textContent()) ?? '';
	expect(source).not.toContain('ItemList');
	expect(source).not.toContain('/e/');
});

Then('the directory answers and shows its entries', async ({ page }) => {
	expect(response.status).toBe(200);
	await expect(page.locator(CARD).first()).toBeVisible({ timeout: 15_000 });
});
