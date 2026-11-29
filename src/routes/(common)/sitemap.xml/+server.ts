/**
 * sitemap.xml, for every site: the pages its navigation leads to, its entries, its facilities
 * and its occupation pages, and its WordPress pages when it sits under one.
 *
 * Served at `${base}/sitemap.xml`. unipa.fr, whose root belongs to WordPress, has nginx proxy
 * its own `/sitemap.xml` here, so the one file covers the whole site.
 *
 * Only the site's own parts are read here (its skvar: menu, routes, config); what goes into the
 * file, and why, is in src/lib/sitemap/site.ts. Served on every environment, noindex ones
 * included: robots.txt is what keeps crawlers out, and it names no sitemap on a noindex site.
 */
import { menuNavCats, programsNavLinks } from '$var/variables.ts';
import { hasParentSite } from '#lib/SiteMenu/siteMenu.ts';
import { sitemapConfig } from '#lib/sitemap/config.ts';
import { routePaths } from '#lib/sitemap/pages.ts';
import { siteSources } from '#lib/sitemap/site.ts';
import { sitemapResponse } from '#lib/sitemap/sitemap.ts';
import type { RequestHandler } from './$types';

// Where the skvar is served from: every branch has (var)/variables.ts, and its glob key says
// where. Under routes/(skvar) in a build, in a worktree on a test site server.
const skvarRoot = Object.keys(import.meta.glob('$var/variables.ts'))[0]?.replace(
	/\/\(var\)\/variables\.ts$/,
	''
);

// Every page the site serves: its own skvar's and the shared ones. Escaped parentheses: in a
// glob they are syntax.
const routes = routePaths(
	Object.keys({
		...import.meta.glob('$skvar/**/+page.svelte'),
		...import.meta.glob('/src/routes/\\(common\\)/**/+page.svelte')
	}),
	skvarRoot ? [skvarRoot] : []
);

const hasOccupationRoute =
	Object.keys(import.meta.glob('$skvar/annuaire/\\[slug\\]/+page.svelte')).length > 0;

const programRoots = Object.values(programsNavLinks)
	.map((program) => program.href)
	.filter((href): href is string => !!href);

export const GET: RequestHandler = ({ url }) =>
	sitemapResponse(
		siteSources({
			origin: url.origin,
			menu: menuNavCats,
			programRoots,
			routes,
			config: sitemapConfig,
			parentSite: hasParentSite,
			hasOccupationRoute
		})
	);
