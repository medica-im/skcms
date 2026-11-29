/**
 * What a site adds to or removes from its sitemap, from its skvar's `(var)/sitemap.ts`
 * (`export const sitemapConfig: SitemapConfig = { … }`), when it has one.
 *
 * Through $var and import.meta.glob, for the reasons src/lib/SiteMenu/siteMenu.ts gives: the
 * file is optional, and a test site server serves its tenant's skvar from a worktree.
 */
import type { SitemapConfig } from './pages';

const modules = import.meta.glob<{ sitemapConfig?: SitemapConfig }>('$var/sitemap.ts', {
	eager: true
});

export const sitemapConfig: SitemapConfig = Object.values(modules)[0]?.sitemapConfig ?? {};
