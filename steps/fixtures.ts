import { test as base } from 'playwright-bdd';
import { apiOrigin, directoryPathOn, siteBasePath } from '../tests/fixtures/session';

/**
 * Entries a scenario may adopt as its own subject.
 *
 * Excludes the IPA entry seed_worker_sites.py plants for
 * entry-tag-categories.feature. That one exists to be TAGGED, and the feed has
 * no defined order, so "the first active entry" sometimes meant it and
 * sometimes did not -- a scenario that cloned it inherited a fixture other
 * scenarios also depend on, and the failures landed features away from the
 * cause. Picking by what an entry IS rather than by where it sorts makes the
 * choice deterministic.
 *
 * Also excludes the clones other workers seed (their slug carries SEED_TAG):
 * the feed lists them while their scenario runs, and a scenario that picked
 * one failed with "source entry not found" once its owner had deleted it.
 */
export function selectableEntries<T extends { entrySlug?: string; active?: boolean }>(
	entries: T[]
): T[] {
	return entries.filter(
		(e) => e.active && e.entrySlug && !e.entrySlug.includes('-ipa') && !/e2eseed/i.test(e.entrySlug)
	);
}

/**
 * Why browser waits in these step files are 8 seconds.
 *
 * Measured, not guessed. Over the steps of passing scenarios on 2026-09-15:
 *
 *   p50 = 0.12s   p90 = 2.76s   p99 = 2.83s   max = 2.86s
 *
 * Not one successful wait exceeded 5s, so 8s is roughly 3x the slowest thing
 * that has ever actually worked. The previous values -- 33 at 15s, 23 at 20s,
 * 11 at 30s -- were sized for the old 15GB box, where a starved chromium really
 * could take that long, and they cost twice on the current one:
 *
 *   * a FAILING step sat there for the full 20 or 30 seconds doing nothing, and
 *     with ~54 failures that was most of a 20-minute run spent waiting;
 *   * and they hid slowness. A wait that should return in 200ms and takes 12s
 *     is a bug, and at a 20s timeout it passes silently.
 *
 * Two kinds of timeout are deliberately NOT 8s, and must not be swept into it:
 *
 *   * `{ cwd: BACKEND_DIR, timeout: ... }` -- an execFile timeout for a
 *     `manage.py shell` in docker, which genuinely costs ~10s a call. Cutting
 *     those breaks every seeding step; they stay at 30-120s.
 *   * the 2s waits, which assert that something does NOT appear. A short wait
 *     is the point there, and raising it only makes the suite slower.
 *
 * If a legitimate wait starts landing near 8s, fix the wait before raising it.
 * ./scripts/slow-scenarios.sh reads the json reporter and shows the outliers.
 */

/**
 * The Playwright `test` every step file builds its steps from.
 *
 * It exists for one reason: **baseURL has to be decided per worker**, and
 * playwright.config.ts cannot do that. That file is evaluated once in the main
 * process, before any worker exists, so TEST_PARALLEL_INDEX is unset there and
 * reading it would hand every worker w0 — the shared dataset the worker sites
 * were built to get rid of, reintroduced silently.
 *
 * A worker-scoped fixture is evaluated inside each worker process instead,
 * where `workerInfo.parallelIndex` is its own index. `page.goto('/e/x')` then
 * resolves against that worker's own site, and so does every step that reads
 * `baseURL` from the fixtures.
 *
 * Worker-scoped rather than test-scoped so it is computed once per process
 * rather than once per scenario; the value cannot change within a worker.
 */
/**
 * Which worker SITE this test runs against.
 *
 * The playwright worker's index, bounded by the number of sites that exist.
 * The pool of worker sites is in one layout at a time (scripts/e2e-workers.sh:
 * base path, directory page, tenant), and the suite is run once per layout
 * (scripts/test-all.sh), so the site a scenario lands on decides nothing about
 * the shape it is tested in.
 */
function workerSlot(testInfo: import('@playwright/test').TestInfo): number {
	const poolSize = Number(
		(testInfo.project.use as { workerPoolSize?: number }).workerPoolSize ?? 0
	);

	// One site per playwright worker, and the worker index IS the site index.
	//
	// No offset and no wrapping: the shape belongs to the SITE, never to a
	// project. An earlier version gave each shape its own project over half the
	// pool, which capped parallelism at half the sites and left the rest idle.
	//
	// A site is not shareable: SEED_TAG derives from it and the cleanup helpers
	// delete by that tag -- `MATCH (n) WHERE n.e2eSeed0 = true DETACH DELETE n`
	// -- so two workers on one site means one scenario's teardown destroys
	// another's entry mid-run. That surfaced as "entry <uid> missing from
	// listing" with the entry gone from the graph, and as facility-deletion
	// getting 404 where it expected 409.
	if (poolSize && testInfo.parallelIndex >= poolSize) {
		throw new Error(
			`playwright worker ${testInfo.parallelIndex} has no worker site: only ` +
				`${poolSize} are seeded. Lower PLAYWRIGHT_WORKERS, or raise E2E_WORKERS ` +
				`and reseed.`
		);
	}
	return testInfo.parallelIndex;
}

/**
 * The base path the site under test is served under, for a step that needs it.
 *
 * Derived from `baseURL` -- the origin this test's own fixture resolved -- and
 * NOT from siteBasePath() with no argument, which falls back to
 * TEST_PARALLEL_INDEX: a step is handed the site it runs on, and has no reason
 * to trust a second source for it.
 */
export function basePathOf(baseURL: string | undefined): string {
	if (!baseURL) return '';
	const worker = new URL(baseURL).hostname.match(/^w(\d+)\./);
	return worker ? siteBasePath(Number(worker[1])) : siteBasePath();
}

/**
 * The directory page of the site under test, base path included, so the `page`
 * fixture passes it through untouched.
 *
 * Read from the site's directory, not written in the step: santelyon3 lists at
 * /annuaire behind a welcome page while annuaire.medica.im and unipa list on
 * their home, and a hardcoded path is right on one tenant only.
 */
export async function directoryPath(baseURL: string | undefined): Promise<string> {
	const response = await fetch(`${new URL(baseURL!).origin}/api/v1/directory/`, {
		headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' }
	});
	if (!response.ok) throw new Error(`GET /api/v1/directory/ -> ${response.status}`);
	const body = (await response.json()) as { setting?: { path?: string | null } };
	return directoryPathOn(basePathOf(baseURL), body.setting?.path ?? '');
}

export const test = base.extend<{ baseURL: string; page: import('@playwright/test').Page }>({
	// Test-scoped, and typed as a *fixture over the existing option* rather than
	// a worker fixture: `page` reads baseURL from the options layer, so a
	// worker-scoped fixture of the same name is simply not the value page.goto
	// resolves against — navigation fell back to Playwright's inferred
	// http://localhost:3000, or to undefined once that inference was removed.
	baseURL: async ({}, use, testInfo) => {
		const slot = workerSlot(testInfo);
		// Published into the environment as well as returned, because eleven step
		// files resolve their API origin at MODULE scope --
		// `const API_ORIGIN = apiOrigin()` -- where no fixture exists yet. Those
		// files then fetched and
		// seeded against w0 while the browser drove w4, so a scenario looked for
		// data on a site where it had never been created. That single mismatch
		// accounts for most of the base-path failures on 15 Sep: the eleven files
		// are exactly avatar-access, avatar-crop-preview, entry-tag-categories,
		// facility-place-image, facility-rename, facility-deletion and the rest
		// of the list.
		//
		// Set before `use`, so it is in place before any step body runs. Module
		// initialisers still read whatever the first test set -- one worker
		// process only ever serves one slot, so that is this slot.
		process.env.TEST_PARALLEL_INDEX = String(slot);
		await use(apiOrigin(slot));
	},

	/**
	 * `page`, with the site's base path prepended to every relative navigation.
	 *
	 * It cannot be done through baseURL, which is where it belongs by rights:
	 * `new URL('/e/x', 'https://host/annuaire')` is 'https://host/e/x' — a
	 * leading slash resolves against the origin and throws the prefix away. The
	 * only baseURL that survives is one with a trailing slash paired with paths
	 * that have no leading slash, which would mean rewriting every step.
	 *
	 * So the prefix is applied here instead, once, and the thirty-odd steps that
	 * navigate keep writing `/e/${slug}`. '' for every site but unipa, which is
	 * served under /annuaire behind the WordPress that owns its root.
	 */
	page: async ({ page }, use, testInfo) => {
		const prefix = siteBasePath(workerSlot(testInfo));
		if (prefix) {
			const goto = page.goto.bind(page);
			page.goto = (url, options) =>
				goto(url.startsWith('/') && !url.startsWith(prefix) ? `${prefix}${url}` : url, options);
		}
		await use(page);
	}
});

export const expect = test.expect;
