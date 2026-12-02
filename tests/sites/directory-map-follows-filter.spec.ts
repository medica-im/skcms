import { test, expect, type Page } from '@playwright/test';
import { createSessionCookie, sessionCookieName } from '../fixtures/session';
import { directoryPathFor, originFor, requireSite, type SiteName } from './sites';

/**
 * A directory's map frames the entries it lists, whichever filter lists them.
 *
 * The map is one component shared by every directory, and what it was missing
 * was a camera that followed the list: it was set when the map mounted and never
 * again, so choosing a category (or a commune, a facility, a tag) left the map
 * over places that had lost their marker. features/directory-map-follows-filter
 * proves it on seeded entries; this runs it on a tenant's own pages, where the
 * entries are real and the markers are wherever they happen to be.
 *
 * Kind 3 in sites.ts — mount-sensitive: whether the map follows the list is
 * decided by the page that mounts it, so it runs against the mount shapes
 * (SITE_UNDER_TEST = annuaire.medica.im, santelyon3.fr, unipa.fr), not one.
 *
 * Nothing here assumes what the site's entries are. After each choice of
 * category it asserts what is true of any list:
 *
 *   * every marker is in the frame of the map;
 *   * the markers fill a fair part of it — a camera left over a wider list
 *     would still contain them all, and a test that only checked containment
 *     would pass on exactly the bug.
 *
 * The second only means something when the markers are in more than one place.
 * A site whose categories never narrow the map to a different set of places
 * gives this spec nothing to measure, and it says so rather than passing.
 */

const SITE = (process.env.SITE_UNDER_TEST as SiteName) ?? 'santelyon3.fr';
const ORIGIN = originFor(SITE);

/** The share of the frame, in width or in height, the markers' own box must take. */
const FILL = 0.2;

/** How many categories are tried. Two is a change of list; more only costs time. */
const CATEGORIES = 2;

const PLACEHOLDER = 'Sélectionner par catégorie....';

let directoryPath = '/';

test.beforeAll(async () => {
	await requireSite(SITE);
	directoryPath = await directoryPathFor(SITE);
});

type Places = { x: number; y: number }[];

/** Each marker's centre in the map's own frame: 0..1 across and down when it is on screen. */
async function markerPlaces(page: Page): Promise<Places> {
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

const distinctPlaces = (places: Places) =>
	new Set(places.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`)).size;

/** Whether the markers are all in the frame and, if they differ in place, fill a part of it. */
function framed(places: Places): boolean {
	if (!places.length) return false;
	const inside = places.every((p) => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1);
	if (!inside) return false;
	if (distinctPlaces(places) < 2) return true;
	const xs = places.map((p) => p.x);
	const ys = places.map((p) => p.y);
	const width = Math.max(...xs) - Math.min(...xs);
	const height = Math.max(...ys) - Math.min(...ys);
	return Math.max(width, height) >= FILL;
}

async function expectFramed(page: Page, when: string) {
	await expect
		.poll(async () => framed(await markerPlaces(page)), {
			timeout: 8_000,
			message: `${when}: the markers are not framed by the map`
		})
		.toBe(true);
}

/** The labels the category select offers, read by opening it. */
async function offeredCategories(page: Page): Promise<string[]> {
	const input = page.getByPlaceholder(PLACEHOLDER).last();
	await input.click();
	const items = page.locator('.svelte-select-list .item');
	await expect(items.first()).toBeVisible({ timeout: 4_000 });
	const labels = (await items.allInnerTexts()).map((t) => t.trim()).filter(Boolean);
	await page.keyboard.press('Escape');
	return labels;
}

/**
 * The labels of the types that have no premises (a help line, an association's
 * volunteers). Their entries get no marker, by design (createEntriesMapData), so
 * choosing one empties the map and leaves the camera nothing to frame.
 */
async function placelessTypes(): Promise<Set<string>> {
	const response = await fetch(`${new URL(ORIGIN).origin}/api/v2/effector-types`);
	expect(response.ok, `GET /api/v2/effector-types -> ${response.status}`).toBe(true);
	const types = (await response.json()) as {
		name_fr?: string | null;
		label_fr?: string | null;
		immaterial?: boolean;
	}[];
	return new Set(
		types
			.filter((t) => t.immaterial)
			.flatMap((t) => [t.name_fr, t.label_fr])
			.filter((s): s is string => !!s)
			.map((s) => s.trim().toLowerCase())
	);
}

async function choose(page: Page, label: string) {
	const input = page.getByPlaceholder(PLACEHOLDER).last();
	const list = page.locator('.svelte-select-list');
	await expect(async () => {
		await input.click();
		await input.fill(label);
		await expect(list).toBeVisible({ timeout: 2_000 });
		await list.locator('.item', { hasText: label }).first().click();
		await expect(list).toBeHidden({ timeout: 2_000 });
	}).toPass({ timeout: 20_000 });
}

async function openMap(page: Page, path: string) {
	await page.goto(`${ORIGIN}${path}${path.includes('?') ? '&' : '?'}map`, {
		waitUntil: 'domcontentloaded'
	});
	await expect(page.locator('.maplibregl-map canvas.maplibregl-canvas')).toBeVisible({
		timeout: 20_000
	});
	await expect
		.poll(() => page.locator('.maplibregl-marker').count(), { timeout: 20_000 })
		.toBeGreaterThan(0);
}

async function followsEveryChoice(page: Page, path: string) {
	await openMap(page, path);
	await expectFramed(page, 'on opening');

	const placeless = await placelessTypes();
	const categories = (await offeredCategories(page))
		.filter((label) => !placeless.has(label.toLowerCase()))
		.slice(0, CATEGORIES);
	test.skip(
		!categories.length,
		`${SITE} ${path} offers no category with a place to choose: its map cannot be narrowed here`
	);

	let spread = distinctPlaces(await markerPlaces(page)) > 1;
	for (const label of categories) {
		await choose(page, label);
		await expect(page).toHaveURL(/types=/, { timeout: 8_000 });
		await expectFramed(page, `after choosing "${label}"`);
		spread ||= distinctPlaces(await markerPlaces(page)) > 1;

		// Cleared before the next choice: a chosen category replaces the placeholder
		// the select is found by, and clearing is half of what is being tested.
		await page.locator('.clear-select').first().click();
		await expect(page).not.toHaveURL(/types=/, { timeout: 8_000 });
		await expectFramed(page, `after clearing "${label}"`);
	}

	if (!spread) {
		test.info().annotations.push({
			type: 'no signal',
			description: `no list of ${SITE} ${path} has markers in two places: the fit of the frame was not measured`
		});
	}
}

test('the main directory page', async ({ page }) => {
	await followsEveryChoice(page, directoryPath);
});

// A directory of its own on the site that has one, with its own filters. It is
// reserved to the site's staff (its +page.server.ts sends anyone else to sign in),
// so it is browsed as a staff member.
test('the santé mentale directory page', async ({ page }) => {
	test.skip(SITE !== 'santelyon3.fr', 'only santelyon3.fr has this page');
	await page
		.context()
		.addCookies([
			{ name: sessionCookieName(ORIGIN), value: await createSessionCookie('staff', ORIGIN), url: ORIGIN }
		]);
	await followsEveryChoice(page, '/parcours-pluriprofessionnels/sante-mentale/annuaire');
});
