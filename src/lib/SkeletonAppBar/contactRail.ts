import type { MenuNavCat } from '#lib/interfaces/variables.interface.ts';

const contactCategory = (categories: MenuNavCat[]) => categories.find((category) => category.id === 'contact');

/** Whether the rail ends with a tile of its own for the contact page: not when the site's menu has a `contact` group. */
export const ownContactTile = (categories: MenuNavCat[]): boolean => !contactCategory(categories);

/** The categories the wide app bar shows as dropdowns of their own: not the contact group, whose pages are in « Naviguer ». */
export const barCategories = (categories: MenuNavCat[]): MenuNavCat[] =>
	categories.filter((category) => category.id !== 'contact');

/**
 * The pages a site split its contact into, in its menu's order: what the footer lists under
 * « Contact » in place of the single link. Empty for a site whose menu has no such group.
 */
export function contactPages(categories: MenuNavCat[]): { href: string; label: string }[] {
	return (contactCategory(categories)?.list ?? [])
		.flatMap((nav) => nav.list)
		.filter((link) => link.active !== false)
		.map(({ href, label }) => ({ href, label }));
}
