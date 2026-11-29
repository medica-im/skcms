/**
 * The sitemap building blocks every site's sitemap.xml route is made of: the
 * directory's own URLs, WordPress's when a site sits under one, and a response
 * that is all or nothing. Upstreams are stubbed at `fetch`.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('$app/paths', () => ({ resolve: (path: string) => `/annuaire/${path}` }));
vi.mock('#lib/utils/appUrl.ts', () => ({ APP_URL: 'https://api.test' }));

import {
	directoryUrls,
	facilityUrls,
	renderSitemap,
	sitemapResponse,
	UPSTREAM_TIMEOUT_MS
} from './sitemap';
import { wordpressUrls } from './wordpress';

const ORIGIN = 'https://unipa.fr';
const API = 'https://api.test';

type Routes = Record<string, { body: unknown; totalPages?: number; status?: number }>;

const wordpress: Routes = {
	'pages&page=1': {
		body: [
			{ link: `${ORIGIN}/`, modified_gmt: '2026-09-22T07:52:21' },
			{ link: `${ORIGIN}/brouillon-test/`, modified_gmt: '2025-10-02T18:54:33' },
			{ link: `${ORIGIN}/cache/`, yoast_head_json: { robots: { index: 'noindex' } } },
			{ link: 'https://elsewhere.example/page/' }
		]
	},
	'posts&page=1': { body: [{ link: `${ORIGIN}/a/?x=1&y=2` }], totalPages: 2 },
	'posts&page=2': { body: [{ link: `${ORIGIN}/b/` }], totalPages: 2 },
	'categories&page=1': {
		body: [
			{ link: `${ORIGIN}/category/presse2024/`, count: 6 },
			{ link: `${ORIGIN}/category/uncategorized/`, count: 0 }
		]
	}
};

// What /api/v2/sitemap/entries answers: a page a visitor can open, and when it last changed (ms).
const PUBLIC_ENTRY = { slug: 'horel-ipa-93', lastmod: 1790027456687 };

interface StubOptions {
	entries?: { status?: number; body?: unknown };
	/** /api/v2/sitemap/facilities: each facility page a visitor can open, with its slug (or none) and date. */
	facilities?: { status?: number; body?: unknown };
	/** Never answer the entries request; reject only when it is aborted. */
	hangEntries?: boolean;
	/** Hold every response this long, to see how many are in flight at once. */
	delayMs?: number;
}

let inFlight = 0;
let maxInFlight = 0;

function stubFetch(
	routes: Routes,
	{ entries = {}, facilities = {}, hangEntries = false, delayMs = 0 }: StubOptions = {}
) {
	inFlight = maxInFlight = 0;
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string, init?: RequestInit) => {
			const url = new URL(input);
			inFlight++;
			maxInFlight = Math.max(maxInFlight, inFlight);
			try {
				if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
				if (url.href.startsWith(`${API}/api/v2/sitemap/entries`)) {
					if (hangEntries) {
						return await new Promise<Response>((_, reject) =>
							init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))
						);
					}
					return new Response(JSON.stringify(entries.body ?? [PUBLIC_ENTRY]), {
						status: entries.status ?? 200
					});
				}
				if (url.href.startsWith(`${API}/api/v2/sitemap/facilities`)) {
					return new Response(JSON.stringify(facilities.body ?? []), {
						status: facilities.status ?? 200
					});
				}
				const collection = url.pathname.split('/').pop();
				const route = routes[`${collection}&page=${url.searchParams.get('page')}`];
				if (!route) return new Response('[]', { status: 404 });
				return new Response(JSON.stringify(route.body), {
					status: route.status ?? 200,
					headers: { 'x-wp-totalpages': String(route.totalPages ?? 1) }
				});
			} finally {
				inFlight--;
			}
		})
	);
}

const locsOf = (body: string) => [...body.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);

beforeEach(() => stubFetch(wordpress));
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('directoryUrls', () => {
	it('lists the directory root and each active entry, under the base path', async () => {
		const urls = await directoryUrls(ORIGIN);
		expect(urls).toEqual([
			{ loc: `${ORIGIN}/annuaire/` },
			{ loc: `${ORIGIN}/annuaire/e/horel-ipa-93`, lastmod: '2026-09-21T21:50:56.687Z' }
		]);
	});

	/*
	 * Which entries have a public page is the backend's call, made where the
	 * access level and the active flag are known: an inactive or staff-only page
	 * answers 404, and every one listed is a sitemap error in Search Console (on
	 * 27 Sep 2026 unipa's sitemap carried five). The cached entries list is not
	 * asked: it does not follow edits to emails, websites or schedules, so its
	 * dates ran up to a day late.
	 */
	it('lists exactly what the sitemap endpoint answers, and never reads the cached entries list', async () => {
		stubFetch(wordpress, {
			entries: {
				body: [PUBLIC_ENTRY, { slug: 'the-syndicate', lastmod: 1790000000000 }]
			}
		});
		const locs = (await directoryUrls(ORIGIN)).map((u) => u.loc);
		expect(locs).toEqual([
			`${ORIGIN}/annuaire/`,
			`${ORIGIN}/annuaire/e/horel-ipa-93`,
			`${ORIGIN}/annuaire/e/the-syndicate`
		]);
		const asked = vi.mocked(fetch).mock.calls.map(([url]) => String(url));
		expect(asked.some((url) => url.startsWith(`${API}/api/v2/entries`))).toBe(false);
	});

	it('leaves lastmod out for an entry that has none', async () => {
		stubFetch(wordpress, { entries: { body: [{ slug: 'no-date', lastmod: 0 }] } });
		const [, entry] = await directoryUrls(ORIGIN);
		expect(entry).toEqual({ loc: `${ORIGIN}/annuaire/e/no-date` });
	});
});

describe('facilityUrls', () => {
	it("lists each facility the endpoint answers, at its page's address under the base path", async () => {
		stubFetch(wordpress, {
			facilities: {
				body: [
					{ uid: 'f1', slug: 'cabinet-du-centre', lastmod: 1790027456687 },
					{ uid: 'f2', slug: null, lastmod: 0 }
				]
			}
		});
		expect(await facilityUrls(ORIGIN)).toEqual([
			{ loc: `${ORIGIN}/annuaire/sites/cabinet-du-centre`, lastmod: '2026-09-21T21:50:56.687Z' },
			// A facility with no slug is addressed by its uid, as every link to it is.
			{ loc: `${ORIGIN}/annuaire/sites/f2` }
		]);
	});

	it('asks the sitemap endpoint, which is not cached, and not the public facilities list', async () => {
		stubFetch(wordpress);
		await facilityUrls(ORIGIN);
		const asked = vi.mocked(fetch).mock.calls.map(([url]) => String(url));
		expect(asked).toEqual([`${API}/api/v2/sitemap/facilities`]);
	});

	it('answers 503, not a sitemap without its facilities, when the endpoint fails', async () => {
		stubFetch(wordpress, { facilities: { status: 502 } });
		const response = await sitemapResponse([directoryUrls(ORIGIN), facilityUrls(ORIGIN)]);
		expect(response.status).toBe(503);
	});
});

describe('wordpressUrls', () => {
	it("keeps the site's own indexable pages, following pagination", async () => {
		const locs = (await wordpressUrls(ORIGIN)).map((u) => u.loc);
		expect(locs).toEqual([
			`${ORIGIN}/`,
			`${ORIGIN}/brouillon-test/`,
			`${ORIGIN}/a/?x=1&y=2`,
			`${ORIGIN}/b/`,
			`${ORIGIN}/category/presse2024/`
		]);
	});

	it('leaves out the paths it is told to', async () => {
		const locs = (await wordpressUrls(ORIGIN, { exclude: ['/brouillon-test/'] })).map((u) => u.loc);
		expect(locs).not.toContain(`${ORIGIN}/brouillon-test/`);
	});

	it('carries lastmod as UTC', async () => {
		const [home] = await wordpressUrls(ORIGIN);
		expect(home.lastmod).toBe('2026-09-22T07:52:21Z');
	});
});

describe('renderSitemap', () => {
	it('escapes each URL', () => {
		const body = renderSitemap([{ loc: `${ORIGIN}/a/?x=1&y=2`, lastmod: '2026-01-01T00:00:00Z' }]);
		expect(body).toContain(
			'<loc>https://unipa.fr/a/?x=1&amp;y=2</loc><lastmod>2026-01-01T00:00:00Z</lastmod>'
		);
		expect(body.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
	});
});

describe('sitemapResponse', () => {
	it('lists every source, in order, as XML', async () => {
		const response = await sitemapResponse([wordpressUrls(ORIGIN), directoryUrls(ORIGIN)]);
		expect(response.status).toBe(200);
		expect(response.headers.get('content-type')).toMatch(/^application\/xml/);
		const locs = locsOf(await response.text());
		expect(locs[0]).toBe(`${ORIGIN}/`);
		expect(locs.at(-1)).toBe(`${ORIGIN}/annuaire/e/horel-ipa-93`);
	});

	it('answers 503, not a partial sitemap, when WordPress fails', async () => {
		stubFetch({ ...wordpress, 'posts&page=2': { body: [], status: 500 } });
		const response = await sitemapResponse([wordpressUrls(ORIGIN), directoryUrls(ORIGIN)]);
		expect(response.status).toBe(503);
		expect(await response.text()).not.toContain('<urlset');
	});

	it('answers 503 when the directory API fails', async () => {
		stubFetch(wordpress, { entries: { status: 502 } });
		const response = await sitemapResponse([directoryUrls(ORIGIN)]);
		expect(response.status).toBe(503);
		expect(response.headers.get('retry-after')).toBe('3600');
	});

	it('fetches its sources in parallel, not one after another', async () => {
		stubFetch(wordpress, { delayMs: 20 });
		const response = await sitemapResponse([wordpressUrls(ORIGIN), directoryUrls(ORIGIN)]);
		expect(response.status).toBe(200);
		// pages, posts, categories and entries at once; page 2 of posts can
		// only follow page 1.
		expect(maxInFlight).toBe(4);
	});

	it('cuts an upstream off after UPSTREAM_TIMEOUT_MS, answering 503 instead of hanging', async () => {
		stubFetch(wordpress, { hangEntries: true });
		vi.useFakeTimers();
		let response: Response | undefined;
		const pending = sitemapResponse([directoryUrls(ORIGIN)]).then((r) => (response = r));

		await vi.advanceTimersByTimeAsync(UPSTREAM_TIMEOUT_MS - 1);
		expect(response).toBeUndefined();

		await vi.advanceTimersByTimeAsync(1);
		await pending;
		expect(response!.status).toBe(503);
	});
});
