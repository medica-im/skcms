/**
 * Which facet selectors a directory's list offers, on the directory's page.
 *
 * None by default: an entry page can always record who it is for and whether it is
 * free, but a list offers a selector only once someone enables it, so a few entries
 * carrying a facet in a directory not about it never show a chip. Administrators
 * change it as superusers do. Saved at once with the whole list, and put back if
 * refused, like the page's other settings.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import '../../../app.postcss';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';

const remote = vi.hoisted(() => ({ setFacetSelectors: vi.fn() }));
vi.mock('../../../directory.remote', () => remote);

import DirectoryFacetSelectors from './DirectoryFacetSelectors.svelte';
import type { DirectorySettings } from '#lib/interfaces/v2/directory.ts';

const directory = (overrides: Partial<DirectorySettings> = {}): DirectorySettings => ({
	uid: 'd1',
	name: 'cpts-lyon-3-sante-mentale',
	display_name: 'Annuaire',
	title: null,
	owner: null,
	list_owner_entry: true,
	effector_types: [],
	main: false,
	minimum_role: 'anonymous',
	quality_box: 'off',
	card_address: 'link',
	list_navigation: false,
	card_name_and_label: false,
	facet_selectors: [],
	...overrides
});

const toggle = (name: string) => page.getByRole('switch', { name, exact: true });

beforeEach(() => {
	remote.setFacetSelectors.mockReset();
});

describe('DirectoryFacetSelectors', () => {
	it('offers one switch per selector, all off for a directory that enables none', async () => {
		render(DirectoryFacetSelectors, { props: { directory: directory() } });

		for (const name of [
			'Âge',
			'Qui peut les contacter',
			'Niveau de recours',
			'Public',
			'Gratuit',
			'Anonyme'
		]) {
			await expect.element(toggle(name)).toBeVisible();
			await expect.element(toggle(name)).not.toBeChecked();
		}
	});

	it('shows the selectors the directory enables as on', async () => {
		render(DirectoryFacetSelectors, {
			props: { directory: directory({ facet_selectors: ['free', 'anonymous'] }) }
		});

		await expect.element(toggle('Gratuit')).toBeChecked();
		await expect.element(toggle('Anonyme')).toBeChecked();
		await expect.element(toggle('Âge')).not.toBeChecked();
	});

	it("saves the whole list at once, in the vocabulary's order, and says so", async () => {
		remote.setFacetSelectors.mockResolvedValue({ success: true, status: 200 });
		render(DirectoryFacetSelectors, {
			props: { directory: directory({ facet_selectors: ['anonymous'] }) }
		});

		await toggle('Gratuit').click();

		expect(remote.setFacetSelectors).toHaveBeenCalledWith({
			uid: 'd1',
			facet_selectors: ['free', 'anonymous']
		});
		await expect.element(page.getByTestId('facet-selectors-saved')).toBeVisible();
	});

	it('turns the last one off with an empty list', async () => {
		remote.setFacetSelectors.mockResolvedValue({ success: true, status: 200 });
		render(DirectoryFacetSelectors, {
			props: { directory: directory({ facet_selectors: ['free'] }) }
		});

		await toggle('Gratuit').click();

		expect(remote.setFacetSelectors).toHaveBeenCalledWith({ uid: 'd1', facet_selectors: [] });
	});

	it('puts the switch back when the change is refused', async () => {
		remote.setFacetSelectors.mockResolvedValue({ success: false, status: 403 });
		render(DirectoryFacetSelectors, { props: { directory: directory() } });

		await toggle('Gratuit').click();

		await expect.element(toggle('Gratuit')).not.toBeChecked();
		await expect.element(page.getByRole('alert')).toBeVisible();
	});

	it('puts the switch back when the request fails', async () => {
		remote.setFacetSelectors.mockRejectedValue(new Error('network'));
		render(DirectoryFacetSelectors, { props: { directory: directory() } });

		await toggle('Gratuit').click();

		await expect.element(toggle('Gratuit')).not.toBeChecked();
		await expect.element(page.getByRole('alert')).toBeVisible();
	});

	it('keeps a switch a tap target: 44px', async () => {
		render(DirectoryFacetSelectors, { props: { directory: directory() } });

		await expect.element(toggle('Gratuit')).toBeVisible();
		expect(toggle('Gratuit').element().getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
	});
});
