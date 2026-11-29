/**
 * The pages the shared app bar and footer link to, whatever the site's own menu holds.
 *
 * Each condition mirrors the component that renders the link: SkeletonAppBar.svelte (the
 * "Navigate" popup, rendered only when no parent-site menu replaces the site's own navigation)
 * and Footer.svelte (the resources, programmes and legal columns). The footer's privacy
 * policy link is commented out there, so it is not one of these. The crawl spec that runs on
 * every site is what notices these two drifting apart.
 */

export interface ChromeContext {
	/** `directory.setting.path || '/'`: where the directory is served. */
	directoryPath: string;
	/** A parent-site menu (`$var/siteMenu.ts`) replaces the site's own navigation and footer. */
	parentSite: boolean;
	/** The organization has a Google calendar: both its id and its API key. */
	calendar: boolean;
	/** `organization.category.name == 'msp'`, which adds the programmes column to the footer. */
	msp: boolean;
	/** The `href` of each programme (`programsNavLinks`). */
	programRoots: string[];
}

export function chromeLinks(c: ChromeContext): string[] {
	const links: string[] = [];
	if (!c.parentSite) {
		links.push('/');
		if (c.directoryPath !== '/') links.push(c.directoryPath);
		links.push('/sites');
		if (c.calendar) links.push('/calendrier');
		links.push('/contact');
	}
	links.push('/mentions-legales');
	if (c.msp && !c.parentSite) links.push(...c.programRoots);
	return [...new Set(links)];
}
