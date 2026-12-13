/**
 * The phone menu's « Contact » tile. Most sites have one contact page, reached by a tile of its
 * own at the bottom of the rail. A site that splits contact into several pages (santelyon3.fr:
 * « Nous écrire » and « Nous trouver ») declares a `contact` group in its menu instead, which
 * the rail shows as a tile opening both: the standalone tile then goes, or Contact shows twice.
 */
import { describe, expect, it } from 'vitest';
import { ownContactTile, contactPages, barCategories } from './contactRail';
import type { MenuNavCat } from '#lib/interfaces/variables.interface.ts';

const category = (id: string, links: { href: string; label: string; active?: boolean }[] = []) =>
	({ id, title: { en: id, fr: id }, docsIcon: 'envelope', list: [{ id, title: { en: id, fr: id }, list: links }] }) as unknown as MenuNavCat;

describe('ownContactTile', () => {
	it('keeps the standalone tile for a site whose menu has no contact group', () => {
		expect(ownContactTile([category('cpts'), category('prevention')])).toBe(true);
		expect(ownContactTile([])).toBe(true);
	});

	it('drops it for a site whose menu has its own contact group', () => {
		expect(ownContactTile([category('cpts'), category('contact')])).toBe(false);
	});
});

/**
 * The footer's « Contact » chapter, from the same menu group: the pages a site split its
 * contact into, listed where the one « Contact » link was. A site without the group keeps the
 * single link, and the footer keeps its three chapters.
 */
describe('contactPages', () => {
	it('lists the pages of the contact group, in the menu order', () => {
		const pages = contactPages([
			category('cpts'),
			category('contact', [
				{ href: '/contact', label: 'Nous écrire' },
				{ href: '/nous-trouver', label: 'Nous trouver' }
			])
		]);

		expect(pages).toEqual([
			{ href: '/contact', label: 'Nous écrire' },
			{ href: '/nous-trouver', label: 'Nous trouver' }
		]);
	});

	it('leaves out a page the menu has switched off', () => {
		const pages = contactPages([
			category('contact', [
				{ href: '/contact', label: 'Nous écrire' },
				{ href: '/nous-trouver', label: 'Nous trouver', active: false }
			])
		]);

		expect(pages.map((p) => p.href)).toEqual(['/contact']);
	});

	it('is empty for a site whose menu has no contact group', () => {
		expect(contactPages([category('cpts')])).toEqual([]);
		expect(contactPages([])).toEqual([]);
	});
});

/**
 * On a wide screen the contact group is not a dropdown of the app bar's own: a fifth dropdown
 * wrapped the menu onto a second row and squeezed the site's name into three lines. Its pages
 * are in « Naviguer », in place of the single Contact link.
 */
describe('barCategories', () => {
	it('leaves the contact group out of the bar', () => {
		const ids = barCategories([category('cpts'), category('contact'), category('prevention')]).map((c) => c.id);

		expect(ids).toEqual(['cpts', 'prevention']);
	});

	it('keeps every category of a site with no contact group', () => {
		expect(barCategories([category('cpts'), category('prevention')]).map((c) => c.id)).toEqual(['cpts', 'prevention']);
	});
});
