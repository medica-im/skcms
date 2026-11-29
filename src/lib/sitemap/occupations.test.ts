/**
 * The occupation pages in a sitemap: exactly the ones the home page links.
 *
 * `/annuaire/{type}` lists the organization's own team members of one occupation. A site links
 * it from the home page (Organization/Occupations.svelte) only when its directory has the
 * `type_slug` setting on, and only for occupations that have members of that organization.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('$app/paths', () => ({ resolve: (path: string) => `/${path}` }));

import { occupationUrls } from './occupations';
import type { Entry } from '#lib/store/directoryStoreInterface.ts';

const ORG = 'org-msp';

const entry = (over: Record<string, unknown> = {}) =>
	({
		uid: 'e1',
		active: true,
		memberships: [ORG],
		updatedAt: 1_000,
		effector_type: { uid: 't-ortho', name: 'orthophoniste', slug: 'orthophoniste' },
		...over
	}) as unknown as Entry;

const urls = (entries: Entry[], over = {}) =>
	occupationUrls('https://msp-vedene.fr', entries, {}, {
		orgUid: ORG,
		dirPath: '/annuaire',
		typeSlug: true,
		...over
	});

describe('occupationUrls', () => {
	it('lists one page per occupation the organization has members in, under the directory', () => {
		const list = urls([
			entry(),
			entry({ uid: 'e2', updatedAt: 5_000 }),
			entry({ uid: 'e3', effector_type: { uid: 't-dent', name: 'dentiste', slug: 'dentiste' } })
		]);
		expect(list.map((u) => u.loc).sort()).toEqual([
			'https://msp-vedene.fr/annuaire/dentiste',
			'https://msp-vedene.fr/annuaire/orthophoniste'
		]);
	});

	it('dates the page by the latest of its entries', () => {
		const [page] = urls([entry({ updatedAt: 1_000 }), entry({ uid: 'e2', updatedAt: 5_000 })]);
		expect(page.lastmod).toBe(new Date(5_000).toISOString());
	});

	it('lists nothing when the directory has no occupation pages: the setting is off', () => {
		expect(urls([entry()], { typeSlug: false })).toEqual([]);
	});

	it("leaves out occupations of people who are not the organization's members", () => {
		expect(urls([entry({ memberships: ['another-org'] })])).toEqual([]);
	});

	it('leaves out an inactive entry', () => {
		expect(urls([entry({ active: false })])).toEqual([]);
	});

	it('serves a directory at the root without a double slash', () => {
		const [page] = urls([entry()], { dirPath: '/' });
		expect(page.loc).toBe('https://msp-vedene.fr/orthophoniste');
	});
});
