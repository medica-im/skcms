import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { test, directoryPath } from './fixtures';
import { cloneEntry, removeClonedEntry, clearApiCache, djangoShell, SEED_TAG, type ClonedEntry } from './seed';
import { pick } from './entry-creation-flow.steps';

const { Given, When, Then, After } = createBdd(test);

type Page = import('@playwright/test').Page;

type ApiEntry = {
	uid?: string;
	entrySlug?: string;
	active?: boolean;
	effector_type?: { name: string; label?: string | null; uid: string };
};

const ctx: { clone?: ClonedEntry; facilityUid?: string; otherCategory?: string } = {};

After(async () => {
	const { clone, facilityUid } = ctx;
	ctx.clone = undefined;
	ctx.facilityUid = undefined;
	ctx.otherCategory = undefined;
	if (clone) await removeClonedEntry(clone.uid);
	if (facilityUid) {
		await djangoShell(`
from neomodel import db
db.cypher_query("MATCH (f:Facility {uid: $uid}) WHERE f.${SEED_TAG} DETACH DELETE f", {"uid": ${JSON.stringify(facilityUid)}})
`);
	}
});

/**
 * A clone of one of the site's entries, moved to a facility of its own in
 * Marseille. Every entry of a worker site is at one facility, so without one
 * far away the framing of the map cannot be told from any other view.
 */
Given('an entry of my own is in the address book, far from all the others', async ({ baseURL }) => {
	const response = await fetch(`${new URL(baseURL).origin}/api/v2/entries`);
	expect(response.ok, `GET /api/v2/entries -> ${response.status}`).toBe(true);
	const entries = (await response.json()) as ApiEntry[];
	const active = entries.filter((e) => e.active && e.effector_type);
	const source = active.find((e) => e.entrySlug?.endsWith('-entry-0'));
	expect(source, 'no -entry-0 on this site: re-run seed_worker_sites.py').toBeTruthy();
	const other = active.find((e) => e.effector_type!.uid !== source!.effector_type!.uid);
	expect(other, 'the site has entries of one category only').toBeTruthy();
	ctx.otherCategory = other!.effector_type!.label ?? other!.effector_type!.name;

	ctx.clone = await cloneEntry({ sourceUid: source!.uid! });
	const slug = `e2e-far-${SEED_TAG.toLowerCase()}-${Math.random().toString(36).slice(2, 8)}`;
	const out = await djangoShell(`
from neomodel import db
rows, _ = db.cypher_query("""
MATCH (e:Entry {uid: $entry})-[r:HAS_FACILITY]->(:Facility)-[:LOCATED_IN_THE_ADMINISTRATIVE_TERRITORIAL_ENTITY]->(commune:Commune)
WITH e, r, commune LIMIT 1
DELETE r
CREATE (f:Facility {uid: randomUUID(), name: 'e2e far facility', slug: $slug,
                    street: '1 rue du Test', zip: '13001', zoom: 15, ${SEED_TAG}: true})
SET f.location = point({longitude: 5.3698, latitude: 43.2965, crs: 'WGS-84'})
MERGE (f)-[:LOCATED_IN_THE_ADMINISTRATIVE_TERRITORIAL_ENTITY]->(commune)
MERGE (e)-[:HAS_FACILITY]->(f)
RETURN f.uid
""", {"entry": ${JSON.stringify(ctx.clone.uid)}, "slug": ${JSON.stringify(slug)}})
assert rows, "the clone has no facility with a commune to move away from"
print("FAR_FACILITY", rows[0][0])
`);
	const match = out.match(/FAR_FACILITY (\S+)/);
	if (!match) throw new Error(`moving the clone away failed: ${out}`);
	ctx.facilityUid = match[1];
	await clearApiCache();
});

const map = (page: Page) => page.locator('.maplibregl-map').first();
const markers = (page: Page) => page.locator('.maplibregl-marker');

When('I open the address book on the map', async ({ page, baseURL }) => {
	await page.goto(`${await directoryPath(baseURL)}?map`, { waitUntil: 'domcontentloaded' });
	await expect(map(page).locator('canvas.maplibregl-canvas')).toBeVisible({ timeout: 15_000 });
	// Two places on the map: the far entry's and the site's own.
	await expect.poll(() => markers(page).count(), { timeout: 15_000 }).toBeGreaterThan(1);
});

When('I choose a category the far entry does not have', async ({ page }) => {
	await pick(page, 'Sélectionner par catégorie....', ctx.otherCategory!);
});

When('I clear the category', async ({ page }) => {
	const clear = page.locator('.clear-select').first();
	await expect(async () => {
		await clear.click();
		await expect(page.locator('.clear-select')).toHaveCount(0, { timeout: 2_000 });
	}).toPass({ timeout: 20_000 });
});

/** Each marker's box against the map's, as fractions of the map's own width and height. */
async function markerPlaces(page: Page) {
	return await page.evaluate(() => {
		const frame = document.querySelector('.maplibregl-map')!.getBoundingClientRect();
		return [...document.querySelectorAll('.maplibregl-marker')].map((el) => {
			const box = el.getBoundingClientRect();
			return {
				x: (box.left + box.width / 2 - frame.left) / frame.width,
				y: (box.top + box.height / 2 - frame.top) / frame.height
			};
		});
	});
}

// Polled: the camera takes a moment to settle after the markers change.
Then('every marker is in the frame of the map', async ({ page }) => {
	await expect
		.poll(
			async () => {
				const places = await markerPlaces(page);
				return places.length > 1 && places.every((p) => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1);
			},
			{ timeout: 8_000, message: 'a marker is outside the frame of the map' }
		)
		.toBe(true);
});

// A map still framing the far entry's city holds the site's own entries at its edge.
Then('the markers left are in the middle of the map', async ({ page }) => {
	await expect
		.poll(
			async () => {
				const places = await markerPlaces(page);
				return (
					places.length > 0 &&
					places.every((p) => p.x >= 0.25 && p.x <= 0.75 && p.y >= 0.25 && p.y <= 0.75)
				);
			},
			{ timeout: 8_000, message: 'the markers left are not in the middle of the map' }
		)
		.toBe(true);
});
