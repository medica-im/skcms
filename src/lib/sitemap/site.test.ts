/**
 * What goes into a site's sitemap, assembled from its pages, its directory and its place.
 *
 * The site's variable parts (its menu, its routes, its config) are passed in, so these tests
 * read the same whichever skvar branch is checked out. Upstreams are stubbed at `fetch`.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('$app/paths', () => ({ resolve: (path: string) => `/${path}` }));
vi.mock('#lib/utils/appUrl.ts', () => ({ APP_URL: 'https://api.test' }));

import { sitemapResponse } from './sitemap';
import { siteSources, type SiteSitemap } from './site';
import type { MenuNavCat } from '#lib/interfaces/variables.interface.ts';

const ORIGIN = 'https://msp-vedene.fr';

const menu = [
	{
		id: 'prevention',
		title: { en: '', fr: '' },
		docsIcon: 'x',
		list: [
			{
				id: 'prevention',
				title: { en: '', fr: '' },
				href: '/prevention',
				list: [
					{ href: '/prevention/canicule', label: '', keywords: '', icon: null },
					{ href: '/prevention/hidden', label: '', keywords: '', icon: null, active: false }
				]
			}
		]
	}
] as unknown as MenuNavCat[];

const member = (slug: string) => ({
	uid: `e-${slug}`,
	active: true,
	memberships: ['org-1'],
	updatedAt: 2_000,
	effector_type: { uid: `t-${slug}`, name: slug, slug }
});

/** The labels of an occupation in the three genders, singular and plural, as /effector-type-labels gives them. */
const labelsOf = (slug: string) => ({
	[`t-${slug}`]: {
		S: { F: slug, M: slug, N: slug },
		P: { F: `${slug}s`, M: `${slug}s`, N: `${slug}s` }
	}
});

interface Answers {
	organization?: object;
	directory?: object;
	organizationStatus?: number;
	wordpress?: boolean;
}

function stubFetch({ organization, directory, organizationStatus = 200 }: Answers = {}) {
	const answers: Record<string, () => Response> = {
		'/api/v2/organization': () =>
			new Response(
				JSON.stringify(organization ?? { uid: 'org-1', category: { name: 'msp', slug: 'maison-de-sante' } }),
				{ status: organizationStatus }
			),
		'/api/v2/directory': () =>
			new Response(
				JSON.stringify(directory ?? { setting: { path: '/annuaire', type_slug: true } })
			),
		'/api/v2/sitemap/entries': () => new Response(JSON.stringify([{ slug: 'anne-ide-84', lastmod: 0 }])),
		'/api/v2/sitemap/facilities': () =>
			new Response(JSON.stringify([{ uid: 'f1', slug: 'maison-de-sante', lastmod: 0 }])),
		'/api/v2/entries': () => new Response(JSON.stringify([member('orthophoniste'), member('dentiste')])),
		'/api/v2/effector-type-labels': () =>
			new Response(JSON.stringify({ ...labelsOf('orthophoniste'), ...labelsOf('dentiste') }))
	};
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string) => {
			const url = new URL(input);
			if (url.pathname.startsWith('/wp-json/')) {
				const body = url.pathname.endsWith('/pages')
					? [{ link: `${ORIGIN}/contact/`, modified_gmt: '2026-09-22T07:52:21' }]
					: [];
				return new Response(JSON.stringify(body), { headers: { 'x-wp-totalpages': '1' } });
			}
			return (answers[url.pathname] ?? (() => new Response('', { status: 404 })))();
		})
	);
}

const site = (over: Partial<SiteSitemap> = {}): SiteSitemap => ({
	origin: ORIGIN,
	menu,
	programRoots: ['/prevention'],
	routes: new Set(['/', '/prevention', '/prevention/canicule', '/prevention/hidden', '/sites', '/contact', '/mentions-legales', '/annuaire']),
	config: {},
	parentSite: false,
	hasOccupationRoute: true,
	...over
});

const locs = async (over: Partial<SiteSitemap> = {}) => {
	const response = await sitemapResponse(siteSources(site(over)));
	expect(response.status).toBe(200);
	return [...(await response.text()).matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
};

beforeEach(() => stubFetch());
afterEach(() => vi.unstubAllGlobals());

describe('siteSources: a maison de santé with its directory under /annuaire', () => {
	it('lists the home page, the pages its navigation leads to, its entries, facilities and occupations', async () => {
		expect(await locs()).toEqual([
			`${ORIGIN}/`,
			`${ORIGIN}/e/anne-ide-84`,
			// the menu, then the shared navigation
			`${ORIGIN}/prevention`,
			`${ORIGIN}/prevention/canicule`,
			`${ORIGIN}/annuaire`,
			`${ORIGIN}/sites`,
			`${ORIGIN}/contact`,
			`${ORIGIN}/mentions-legales`,
			`${ORIGIN}/sites/maison-de-sante`,
			expect.stringMatching(/\/annuaire\/(orthophoniste|dentiste)$/),
			expect.stringMatching(/\/annuaire\/(orthophoniste|dentiste)$/)
		]);
	});

	it('does not list a page its menu hides', async () => {
		expect(await locs()).not.toContain(`${ORIGIN}/prevention/hidden`);
	});

	it('does not list a page the site has no route for, however it is linked', async () => {
		expect(await locs({ routes: new Set(['/', '/sites']) })).not.toContain(`${ORIGIN}/prevention`);
	});

	it('leaves the occupation pages out when the directory does not use them', async () => {
		stubFetch({ directory: { setting: { path: '/annuaire', type_slug: false } } });
		expect((await locs()).some((loc) => /\/annuaire\/(orthophoniste|dentiste)$/.test(loc))).toBe(false);
	});

	it('leaves the occupation pages out when the site has no such route', async () => {
		expect(
			(await locs({ hasOccupationRoute: false })).some((loc) => /\/annuaire\/(orthophoniste|dentiste)$/.test(loc))
		).toBe(false);
	});

	it('links the calendar page when the organization has a calendar', async () => {
		stubFetch({
			organization: { uid: 'org-1', category: { name: 'cpts', slug: 'cpts' }, google_calendar_id: 'id', google_calendar_api_key: 'key' }
		});
		expect(await locs({ routes: new Set(['/', '/calendrier']) })).toContain(`${ORIGIN}/calendrier`);
	});

	it('answers 503, not a sitemap missing the site, when the organization cannot be read', async () => {
		stubFetch({ organizationStatus: 502 });
		const response = await sitemapResponse(siteSources(site()));
		expect(response.status).toBe(503);
	});
});

describe('siteSources: a site under a WordPress parent', () => {
	const parent = { parentSite: true, config: { wordpress: { exclude: ['/qui-sommes-nous-test/'] } } };

	it('lists WordPress first, and of the shared navigation only the legal notice', async () => {
		stubFetch({ directory: { setting: { path: '/', type_slug: false } } });
		const list = await locs({ ...parent, hasOccupationRoute: false });
		expect(list[0]).toBe(`${ORIGIN}/contact/`);
		expect(list).toContain(`${ORIGIN}/mentions-legales`);
		expect(list).not.toContain(`${ORIGIN}/sites`);
	});

	it('reads WordPress only when the site is configured with one', async () => {
		await locs();
		const asked = vi.mocked(fetch).mock.calls.map(([url]) => String(url));
		expect(asked.some((url) => url.includes('/wp-json/'))).toBe(false);
	});
});
