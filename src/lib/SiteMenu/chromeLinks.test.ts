/**
 * The pages the shared app bar and footer link to, whatever the site's own menu holds.
 *
 * The sitemap lists a page when the site's own navigation leads to it, so these links count
 * with the menus: the app bar's "Navigate" popup and the footer link the same few pages
 * under conditions of their own (a calendar, a parent-site menu, the MSP category).
 */
import { describe, it, expect } from 'vitest';
import { chromeLinks, type ChromeContext } from './chromeLinks';

const site: ChromeContext = {
	directoryPath: '/',
	parentSite: false,
	calendar: false,
	msp: false,
	programRoots: []
};

describe('chromeLinks', () => {
	it('links the home page, the sites, the contact page and the legal notice', () => {
		expect(chromeLinks(site)).toEqual(['/', '/sites', '/contact', '/mentions-legales']);
	});

	it("links the directory when it is not the site's root page", () => {
		expect(chromeLinks({ ...site, directoryPath: '/annuaire' })).toEqual([
			'/',
			'/annuaire',
			'/sites',
			'/contact',
			'/mentions-legales'
		]);
	});

	it('links the calendar only when the organization has one', () => {
		expect(chromeLinks({ ...site, calendar: true })).toContain('/calendrier');
		expect(chromeLinks(site)).not.toContain('/calendrier');
	});

	it('links the programmes of a maison de santé from the footer, and no other category', () => {
		const programs = { programRoots: ['/prevention', '/education-sante'] };
		expect(chromeLinks({ ...site, msp: true, ...programs })).toEqual(
			expect.arrayContaining(['/prevention', '/education-sante'])
		);
		expect(chromeLinks({ ...site, ...programs })).not.toContain('/prevention');
	});

	it('links no privacy policy: the footer keeps that link commented out', () => {
		expect(chromeLinks(site)).not.toContain('/politique-de-confidentialite');
	});

	it("links only the legal notice when a parent site's menu replaces the site's own", () => {
		// unipa.fr: the app bar's navigate popup is not rendered, and the footer is the parent
		// site's. The home page, the contact page and the privacy policy are WordPress's.
		expect(chromeLinks({ ...site, parentSite: true, calendar: true })).toEqual(['/mentions-legales']);
	});

	it('lists a page once', () => {
		const links = chromeLinks({ ...site, msp: true, programRoots: ['/sites', '/contact'] });
		expect(new Set(links).size).toBe(links.length);
	});
});
