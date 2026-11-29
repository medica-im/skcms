import { test } from '@playwright/test';
import { requireSite, type SiteName } from './sites';
import { checkSitemap } from './sitemapCheck';

/**
 * The sitemap of msp-vedene.fr lists the pages its navigation leads to, and only pages that exist.
 * See sitemapCheck.ts.
 */

const SITE: SiteName = 'msp-vedene.fr';

test.beforeAll(async () => await requireSite(SITE));

test('the sitemap of msp-vedene.fr lists what its navigation leads to', async () => {
	test.setTimeout(5 * 60_000);
	await checkSitemap(SITE);
});
