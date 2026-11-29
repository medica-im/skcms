/**
 * Everything a site's sitemap.xml is made of, in the order it is written.
 *
 * The one route that serves every site (src/routes/(common)/sitemap.xml) passes in what only
 * the site knows: its menu, its routes, its config. What the backend knows about the site (its
 * organization and its directory) is read here, once, and shared by the sources that need it.
 *
 * Sources are promises already started, so they run in parallel; sitemapResponse makes the
 * whole file all or nothing.
 */
import { APP_URL } from '#lib/utils/appUrl.ts';
import { chromeLinks } from '#lib/SiteMenu/chromeLinks.ts';
import type { MenuNavCat } from '#lib/interfaces/variables.interface.ts';
import type { Labels } from '#lib/interfaces/label.interace.ts';
import type { Entry } from '#lib/store/directoryStoreInterface.ts';
import { directoryUrls, facilityUrls, fetchJson, type SitemapUrl } from './sitemap';
import { occupationUrls } from './occupations';
import { pageUrls, staticPaths, type SitemapConfig } from './pages';
import { wordpressUrls } from './wordpress';

export interface SiteSitemap {
	/** The public origin: `url.origin`, which adapter-node takes from ORIGIN. */
	origin: string;
	/** `menuNavCats` of the site's skvar. */
	menu: MenuNavCat[];
	/** The `href` of each of the site's programmes (`programsNavLinks`). */
	programRoots: string[];
	/** The addresses the site has a page for, see routePaths. */
	routes: Set<string>;
	config: SitemapConfig;
	/** A parent-site menu replaces the site's own navigation (`hasParentSite`). */
	parentSite: boolean;
	/** The site's skvar has the `annuaire/[slug]` occupation route. */
	hasOccupationRoute: boolean;
}

// The fields of what the root layout reads that the sitemap needs.
interface OrganizationFields {
	uid: string;
	category?: { name?: string };
	google_calendar_id?: string | null;
	google_calendar_api_key?: string | null;
}

interface DirectoryFields {
	setting: { path?: string | null; type_slug?: boolean };
}

export function siteSources(site: SiteSitemap): Promise<SitemapUrl[]>[] {
	const { origin, config } = site;
	const context = Promise.all([
		fetchJson<OrganizationFields>(`${APP_URL}/api/v2/organization`),
		fetchJson<DirectoryFields>(`${APP_URL}/api/v1/directory/`)
	]).then(([{ body: organization }, { body: directory }]) => ({
		organization,
		directoryPath: directory.setting.path || '/',
		typeSlug: !!directory.setting.type_slug
	}));

	const pages = context.then(({ organization, directoryPath }) =>
		pageUrls(
			origin,
			staticPaths({
				menu: site.menu,
				chrome: chromeLinks({
					directoryPath,
					parentSite: site.parentSite,
					calendar: !!(organization.google_calendar_id && organization.google_calendar_api_key),
					msp: organization.category?.name === 'msp',
					programRoots: site.programRoots
				}),
				routes: site.routes,
				config
			})
		)
	);

	const occupations = context.then(async ({ organization, directoryPath, typeSlug }) => {
		if (!site.hasOccupationRoute || !typeSlug) return [];
		const [{ body: entries }, { body: labels }] = await Promise.all([
			fetchJson<Entry[]>(`${APP_URL}/api/v2/entries`),
			fetchJson<Labels>(`${APP_URL}/api/v2/effector-type-labels`)
		]);
		return occupationUrls(origin, entries, labels, {
			orgUid: organization.uid,
			dirPath: directoryPath,
			typeSlug
		});
	});

	return [
		...(config.wordpress
			? [wordpressUrls(origin, { exclude: config.wordpress.exclude ?? [] })]
			: []),
		directoryUrls(origin),
		pages,
		facilityUrls(origin),
		occupations
	];
}
