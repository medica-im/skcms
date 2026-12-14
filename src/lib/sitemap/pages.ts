/**
 * A site's own pages, for its sitemap.xml: what its menu links to, plus any
 * page the menu leaves out, named by the site's skvar route.
 */
import { base } from '#lib/utils/base.ts';
import type { MenuNavCat } from '#lib/interfaces/variables.interface.ts';
import type { SitemapUrl } from './sitemap';

/** Every category page and every public page the menu shows a link to, once, in menu order. */
export function menuPaths(menu: MenuNavCat[]): string[] {
	const paths = new Set<string>();
	for (const category of menu) {
		for (const nav of category.list) {
			if (nav.href) paths.add(nav.href);
			for (const link of nav.list) {
				if (link.active !== false && !link.reserved) paths.add(link.href);
			}
		}
	}
	return [...paths];
}

/** What a site adds to or removes from the pages its navigation leads to ($var/sitemap.ts). */
export interface SitemapConfig {
	/** Pages linked only from page text, which menu data cannot show. */
	include?: string[];
	/** Pages left out although a menu links them: behind sign-in, say. */
	exclude?: string[];
	/** The WordPress site this one sits under, when it does. */
	wordpress?: { exclude?: string[] };
}

/**
 * The addresses the page files serve, from `import.meta.glob` keys: without route groups,
 * and without routes with a parameter, which answer many addresses rather than one. A key
 * under one of `roots` is read relative to it; any other, relative to its `(skvar)` or
 * `(common)` folder.
 * `[fallback]/contact` is the shared contact page a site gets when its skvar has none.
 */
export function routePaths(files: string[], roots: string[] = []): Set<string> {
	const paths = new Set<string>();
	for (const file of files) {
		// `roots`: where a skvar is served from when that is not `routes/(skvar)`, as on a
		// test site server, which reads its tenant's branch from a worktree.
		const root = roots.find((r) => file.startsWith(`${r}/`));
		const route = root
			? file.slice(root.length + 1)
			: file.replace(/^.*\((?:skvar|common)\)\//, '');
		const path = route
			.replace(/^\[fallback\]\//, '')
			.replace(/\([^)]*\)\//g, '')
			.replace(/\+page\.svelte$/, '')
			.replace(/\/$/, '');
		if (path.includes('[')) continue;
		paths.add(`/${path}`);
	}
	return paths;
}

const withoutQuery = (href: string) => href.split(/[?#]/)[0].replace(/(.)\/$/, '$1');

/**
 * The pages of a site that its own navigation leads to, in this order: its menu (links it
 * hides excluded), the shared app bar and footer, then what the site's config adds.
 *
 * Only addresses that are a page of the site: a menu copied from another site, with links to
 * pages this one does not have, adds nothing. The home page is not here, the directory source
 * lists it. A page the config excludes is out whatever links it.
 */
export function staticPaths({
	menu,
	chrome,
	routes,
	config
}: {
	menu: MenuNavCat[];
	chrome: string[];
	routes: Set<string>;
	config: SitemapConfig;
}): string[] {
	const excluded = new Set(config.exclude ?? []);
	const paths = [...menuPaths(menu), ...chrome, ...(config.include ?? [])].map(withoutQuery);
	return [...new Set(paths)].filter((p) => p !== '/' && routes.has(p) && !excluded.has(p));
}

export async function pageUrls(origin: string, paths: string[]): Promise<SitemapUrl[]> {
	return paths.map((path) => ({ loc: `${origin}${base()}${path}` }));
}
