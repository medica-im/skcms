/**
 * A site's sitemap lists the pages its navigation leads to, and only pages that exist.
 *
 * The sitemap is built from data (the menus, the routes, the site's config) and the navigation
 * is rendered from other data (the app bar, the footer, the menus), so the two can drift: a
 * page added to a menu and missing from the sitemap, a menu entry that leads nowhere, a page
 * behind sign-in listed for a crawler that is then refused. This follows the site's own links
 * from its home page, over plain HTTP, and compares them with the sitemap:
 *
 *   - every `<loc>` is on the site, and answers 200 itself, with no redirect (a sitemap of
 *     redirects wastes a crawler's visit; of errors, it is flagged in Search Console);
 *   - every page the home page links to that answers 200 is in the sitemap.
 *
 * Entries and facilities are the directory's own, listed by the backend; each kind is sampled.
 */
import { expect } from '@playwright/test';
import { basePathFor, originFor, type SiteName } from './sites';

/** How many pages of each directory kind (entries, facilities) are fetched. */
const SAMPLE = 3;

/** Not pages of the site's own navigation, or not a concern of its sitemap. */
const SKIPPED = [
	/^\/_app\//,
	/^\/api\//,
	/^\/auth\//,
	/^\/signin/,
	/^\/signout/,
	/^\/web(\/|$)/,
	/^\/media\//,
	/^\/blog(\/|$)/,
	/^\/_test(\/|$)/,
	/\.[a-z0-9]{2,5}$/i
];

const ENTRY = /^\/e\/[^/]+$/;
const FACILITY = /^\/sites\/[^/]+$/;

/** A path with no query, no hash and no trailing slash ('/' stays). */
const normal = (path: string) => decodeURI(path.replace(/(.)\/+$/, '$1'));

async function status(url: string): Promise<number> {
	const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(60_000) });
	await response.arrayBuffer();
	return response.status;
}

/** The pages of the site a document links to, as paths below the base path. */
function linkedPages(html: string, origin: string, base: string): Set<string> {
	const pages = new Set<string>();
	for (const [, href] of html.matchAll(/href="([^"]*)"/g)) {
		let url: URL;
		try {
			url = new URL(href.replaceAll('&amp;', '&'), `${origin}${base}/`);
		} catch {
			continue;
		}
		if (url.origin !== origin) continue;
		const below = url.pathname.startsWith(base) ? url.pathname.slice(base.length) || '/' : null;
		if (below === null) continue;
		const path = normal(below);
		if (SKIPPED.some((skip) => skip.test(path)) || ENTRY.test(path) || FACILITY.test(path)) continue;
		pages.add(path);
	}
	return pages;
}

export async function checkSitemap(site: SiteName) {
	const origin = originFor(site);
	const base = basePathFor(site);
	const problems: string[] = [];

	const response = await fetch(`${origin}${base}/sitemap.xml`, {
		signal: AbortSignal.timeout(120_000)
	});
	expect(response.status, `${origin}${base}/sitemap.xml`).toBe(200);
	expect(response.headers.get('content-type')).toContain('xml');
	const locs = [...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
	expect(locs.length, 'the sitemap lists no page').toBeGreaterThan(0);

	for (const loc of locs) {
		if (!loc.startsWith(`${origin}/`)) problems.push(`${loc}: not on ${origin}`);
	}

	// What each `<loc>` is: a page, an entry or a facility. The directory's own are sampled.
	const own = locs.filter((loc) => loc.startsWith(`${origin}/`));
	const belowBase = (loc: string) => normal(new URL(loc).pathname.slice(base.length) || '/');
	const pages = own.filter((loc) => !ENTRY.test(belowBase(loc)) && !FACILITY.test(belowBase(loc)));
	const checked = [
		...pages,
		...own.filter((loc) => ENTRY.test(belowBase(loc))).slice(0, SAMPLE),
		...own.filter((loc) => FACILITY.test(belowBase(loc))).slice(0, SAMPLE)
	];
	for (let i = 0; i < checked.length; i += 6) {
		const batch = checked.slice(i, i + 6);
		const statuses = await Promise.all(batch.map(status));
		batch.forEach((loc, j) => {
			if (statuses[j] !== 200) problems.push(`${loc}: answers ${statuses[j]}, not 200`);
		});
	}

	// What a sampled entry's page says about itself: the address the sitemap gives is the one it
	// declares, it carries one description, and its structured data parses and names that address.
	for (const loc of own.filter((loc) => ENTRY.test(belowBase(loc))).slice(0, SAMPLE)) {
		const html = await (await fetch(loc, { signal: AbortSignal.timeout(60_000) })).text();
		const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
		if (canonical !== loc) problems.push(`${loc}: declares ${canonical} as its address`);
		const descriptions = html.match(/<meta name="description"/g)?.length ?? 0;
		if (descriptions !== 1) problems.push(`${loc}: has ${descriptions} meta descriptions, not 1`);
		const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
		if (blocks.length !== 1) {
			problems.push(`${loc}: has ${blocks.length} blocks of structured data, not 1`);
			continue;
		}
		try {
			const { url } = JSON.parse(blocks[0][1]);
			if (url !== loc) problems.push(`${loc}: its structured data names ${url}`);
		} catch {
			problems.push(`${loc}: its structured data is not JSON`);
		}
	}

	// What the site's own navigation leads to, from its home page.
	const home = await fetch(`${origin}${base}/`, { signal: AbortSignal.timeout(60_000) });
	expect(home.status, `${origin}${base}/`).toBe(200);
	const listed = new Set(own.map(belowBase));
	const missing = [...linkedPages(await home.text(), origin, base)].filter(
		(path) => !listed.has(path)
	);
	for (const path of missing) {
		const answer = await status(`${origin}${base}${path === '/' ? '/' : path}`);
		if (answer === 200) problems.push(`${origin}${base}${path}: linked from the home page, absent from the sitemap`);
	}

	expect(problems, problems.join('\n')).toEqual([]);
}
