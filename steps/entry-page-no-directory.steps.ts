import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { basePathOf, test } from './fixtures';
import { ctx } from './entry-page-head.steps';

const { When, Then } = createBdd(test);

// The entry and its removal are entry-page-head's steps.

type Listed = {
	uid: string;
	entrySlug: string;
	memberships?: string[];
	facility?: { uid: string; slug: string };
};

let served = '';

/** The HTML as served, before any script runs: what a crawler's first read sees. */
async function read(page: import('@playwright/test').Page, baseURL: string | undefined, path: string) {
	const address = `${new URL(baseURL!).origin}${basePathOf(baseURL)}${path}`;
	const response = await page.request.get(address);
	expect(response.ok(), `GET ${address} -> ${response.status()}`).toBe(true);
	served = await response.text();
}

async function directory(baseURL: string | undefined): Promise<Listed[]> {
	return (await fetch(`${new URL(baseURL!).origin}/api/v2/entries`)).json();
}

const own = (entries: Listed[]) => entries.find((e) => e.uid === ctx.clone!.uid);

/** The entries the served page names, and those of them it should not. */
function namedOutside(allowed: Set<string>) {
	const named = [...served.matchAll(/entrySlug:"([^"]+)"/g)].map((m) => m[1]);
	return { named, strangers: named.filter((slug) => !allowed.has(slug)) };
}

When("a search engine reads that entry's page", async ({ page, baseURL }) => {
	await read(page, baseURL, `/e/${ctx.clone!.slug}`);
});

When("a search engine reads the page of that entry's facility", async ({ page, baseURL }) => {
	const facility = own(await directory(baseURL))?.facility;
	expect(facility, 'the entry is listed at a facility').toBeDefined();
	await read(page, baseURL, `/sites/${facility!.slug}`);
});

When('a search engine reads the welcome page', async ({ page, baseURL }) => {
	await read(page, baseURL, '/');
});

Then(
	'the page names no entry other than that one and the organizations it belongs to',
	async ({ baseURL }) => {
		const entries = await directory(baseURL);
		const memberships = own(entries)?.memberships ?? [];
		const { named, strangers } = namedOutside(
			new Set([
				ctx.clone!.slug,
				...entries.filter((e) => memberships.includes(e.uid)).map((e) => e.entrySlug)
			])
		);
		expect(named, 'the page carries its own list row').toContain(ctx.clone!.slug);
		expect(strangers).toEqual([]);
	}
);

Then('the page names only entries at that facility', async ({ baseURL }) => {
	const entries = await directory(baseURL);
	const facility = own(entries)!.facility!.uid;
	const { named, strangers } = namedOutside(
		new Set(entries.filter((e) => e.facility?.uid === facility).map((e) => e.entrySlug))
	);
	expect(named, 'the page lists the entry at its facility').toContain(ctx.clone!.slug);
	expect(strangers).toEqual([]);
});

Then('the page names only the organization and its members', async ({ baseURL }) => {
	const origin = new URL(baseURL!).origin;
	const organization = (await (await fetch(`${origin}/api/v2/organization`)).json()) as {
		uid: string;
	};
	const entries = await directory(baseURL);
	const { named, strangers } = namedOutside(
		new Set(
			entries
				.filter((e) => e.uid === organization.uid || e.memberships?.includes(organization.uid))
				.map((e) => e.entrySlug)
		)
	);
	expect(named.length, 'the welcome page shows the team').toBeGreaterThan(0);
	expect(strangers).toEqual([]);
});
