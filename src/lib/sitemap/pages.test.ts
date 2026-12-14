/**
 * A site's own pages in its sitemap, read from the menu that links to them.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('$app/paths', () => ({ resolve: (path: string) => `/${path}` }));

import { menuPaths, pageUrls, routePaths, staticPaths } from './pages';
import type { MenuNavCat } from '#lib/interfaces/variables.interface.ts';

const link = (href: string, extra = {}) => ({
	href,
	label: href,
	keywords: '',
	icon: null,
	...extra
});

const menu = [
	{
		id: 'msp',
		title: { en: 'Clinic', fr: 'Maison de santé' },
		docsIcon: 'x',
		list: [
			// A heading over pages that explain themselves: no page of its own.
			{ id: 'about', title: { en: '', fr: '' }, list: [link('/maison-de-sante/a-propos')] }
		]
	},
	{
		id: 'education',
		title: { en: 'Education', fr: 'Éducation' },
		docsIcon: 'x',
		list: [
			{
				id: 'education-sante',
				title: { en: '', fr: '' },
				href: '/education-sante',
				list: [
					link('/education-sante'),
					link('/education-sante/parentalite', { archive: true }),
					link('/education-sante/hidden', { active: false }),
					link('/education-sante/equipe', { reserved: true })
				]
			}
		]
	}
] as unknown as MenuNavCat[];

describe('menuPaths', () => {
	it('lists every category page and every page the menu links to, once', () => {
		expect(menuPaths(menu)).toEqual([
			'/maison-de-sante/a-propos',
			'/education-sante',
			'/education-sante/parentalite'
		]);
	});

	it('leaves out a link the menu hides', () => {
		expect(menuPaths(menu)).not.toContain('/education-sante/hidden');
	});

	it('leaves out a link the menu shows but only staff can open', () => {
		expect(menuPaths(menu)).not.toContain('/education-sante/equipe');
	});
});

describe('routePaths', () => {
	it('turns page files into the addresses they serve, without route groups', () => {
		expect(
			routePaths([
				'/src/routes/(skvar)/(programs)/prevention/+page.svelte',
				'/src/routes/(skvar)/annuaire/+page.svelte',
				'/src/routes/(common)/mentions-legales/+page.svelte',
				'/src/routes/(skvar)/+page.svelte'
			])
		).toEqual(new Set(['/prevention', '/annuaire', '/mentions-legales', '/']));
	});

	it('leaves out routes with a parameter: they answer many addresses, not one', () => {
		expect(
			routePaths([
				'/src/routes/(skvar)/annuaire/[slug]/+page.svelte',
				'/src/routes/(common)/e/[slug]/+page.svelte'
			])
		).toEqual(new Set());
	});

	it("reads a skvar served from another directory, given that directory's root", () => {
		// A test site server serves its tenant's skvar from a worktree, so the glob keys carry
		// the worktree's path and no (skvar) segment at all.
		const root = '/e2e-sites/lyon3/skvar';
		expect(
			routePaths(
				[
					`${root}/(programs)/prevention/+page.svelte`,
					`${root}/+page.svelte`,
					`${root}/annuaire/[slug]/+page.svelte`
				],
				[root]
			)
		).toEqual(new Set(['/prevention', '/']));
	});

	it('serves /contact from the shared fallback when the site has no page of its own', () => {
		expect(routePaths(['/src/routes/(common)/[fallback]/contact/+page.svelte'])).toEqual(
			new Set(['/contact'])
		);
	});
});

describe('staticPaths', () => {
	// '/' is a route too, and is not listed here: the directory source lists the home page.
	const routes = new Set([
		'/',
		'/maison-de-sante/a-propos',
		'/education-sante',
		'/education-sante/parentalite',
		'/association',
		'/contact',
		'/sites',
		'/mentions-legales',
		'/annuaire'
	]);
	const chrome = ['/', '/annuaire', '/sites', '/contact', '/mentions-legales'];
	const none = { include: [], exclude: [] };

	it('lists the menu first, then the shared navigation, then what the site adds', () => {
		expect(staticPaths({ menu, chrome, routes, config: { ...none, include: ['/association'] } })).toEqual([
			'/maison-de-sante/a-propos',
			'/education-sante',
			'/education-sante/parentalite',
			'/annuaire',
			'/sites',
			'/contact',
			'/mentions-legales',
			'/association'
		]);
	});

	it('does not list a link the menu hides', () => {
		const paths = staticPaths({ menu, chrome, routes, config: none });
		expect(paths).not.toContain('/education-sante/hidden');
	});

	it('lists a page once whatever the query string a menu link carries', () => {
		const tabs = [
			{
				id: 'a',
				title: { en: '', fr: '' },
				docsIcon: 'x',
				list: [
					{
						id: 'association',
						title: { en: '', fr: '' },
						href: '/association?tab=bureau',
						list: [link('/association?tab=bureau'), link('/association?tab=CA')]
					}
				]
			}
		] as unknown as MenuNavCat[];
		expect(staticPaths({ menu: tabs, chrome: [], routes, config: none })).toEqual(['/association']);
	});

	it('leaves out a link that leads to no page of the site: template menu data', () => {
		const paths = staticPaths({ menu, chrome: ['/prevention/vaccins'], routes, config: none });
		expect(paths).not.toContain('/prevention/vaccins');
	});

	it('removes what the site excludes, even when its menu or the include list names it', () => {
		const paths = staticPaths({
			menu,
			chrome,
			routes,
			config: { include: ['/association'], exclude: ['/association', '/education-sante/parentalite'] }
		});
		expect(paths).not.toContain('/association');
		expect(paths).not.toContain('/education-sante/parentalite');
	});
});

describe('pageUrls', () => {
	it('puts each path under the origin', async () => {
		expect(await pageUrls('https://msp-vedene.fr', ['/contact', '/sites'])).toEqual([
			{ loc: 'https://msp-vedene.fr/contact' },
			{ loc: 'https://msp-vedene.fr/sites' }
		]);
	});
});
