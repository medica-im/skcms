/**
 * What a directory's cards show of an entry's place, on the directory's page.
 *
 * Either a link to the facility or the full address, whatever the type of the
 * organization; the map buttons (Google Maps, OSM) exist only on the full
 * address, so their switch is offered only then. Administrators change both as
 * superusers do. Saved at once and put back if refused, like the page's other
 * settings.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import '../../../app.postcss';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';

const remote = vi.hoisted(() => ({ setCardDisplay: vi.fn() }));
vi.mock('../../../directory.remote', () => remote);
const state = vi.hoisted(() => ({ page: { data: { user: { role: 'administrator' } } } }));
vi.mock('$app/state', () => state);

import DirectoryCardDisplay from './DirectoryCardDisplay.svelte';
import type { DirectorySettings } from '#lib/interfaces/v2/directory.ts';

const directory = (overrides: Partial<DirectorySettings> = {}): DirectorySettings => ({
	uid: 'd1',
	name: 'cpts-lyon-3',
	display_name: 'Annuaire',
	title: null,
	owner: null,
	list_owner_entry: true,
	effector_types: [],
	main: true,
	minimum_role: 'anonymous',
	quality_box: 'off',
	card_address: 'link',
	list_navigation: false,
	card_name_and_label: false,
	facet_selectors: [],
	...overrides
});

const link = () => page.getByRole('radio', { name: 'Lien vers le lieu' });
const full = () => page.getByRole('radio', { name: 'Adresse complète' });
const maps = () => page.getByRole('switch', { name: /boutons de carte/ });
const both = () => page.getByRole('switch', { name: /nom complet sous le label/ });

beforeEach(() => {
	remote.setCardDisplay.mockReset();
	state.page.data.user.role = 'administrator';
});

describe('DirectoryCardDisplay: link or address', () => {
	it('shows what the directory has now', async () => {
		render(DirectoryCardDisplay, { props: { directory: directory({ card_address: 'address' }) } });

		await expect.element(full()).toBeChecked();
		await expect.element(link()).not.toBeChecked();
	});

	it('is open to administrators', async () => {
		render(DirectoryCardDisplay, { props: { directory: directory() } });

		await expect.element(link()).toBeEnabled();
	});

	it('saves the choice at once and says so', async () => {
		remote.setCardDisplay.mockResolvedValue({ success: true, status: 200 });
		render(DirectoryCardDisplay, { props: { directory: directory() } });

		await full().click();

		expect(remote.setCardDisplay).toHaveBeenCalledWith({ uid: 'd1', card_address: 'address' });
		await expect.element(page.getByTestId('card-address-saved')).toBeVisible();
	});

	it('puts the old choice back when it is refused', async () => {
		remote.setCardDisplay.mockResolvedValue({ success: false, status: 403 });
		render(DirectoryCardDisplay, { props: { directory: directory() } });

		await full().click();

		await expect.element(link()).toBeChecked();
		await expect.element(page.getByRole('alert')).toBeVisible();
	});

	it('puts the old choice back when the call fails', async () => {
		remote.setCardDisplay.mockRejectedValue(new Error('network'));
		render(DirectoryCardDisplay, { props: { directory: directory() } });

		await full().click();

		await expect.element(link()).toBeChecked();
		await expect.element(page.getByRole('alert')).toBeVisible();
	});
});

describe('DirectoryCardDisplay: the map buttons', () => {
	it('are not offered while the cards show a link', async () => {
		render(DirectoryCardDisplay, { props: { directory: directory({ card_address: 'link' }) } });

		await expect.element(link()).toBeChecked();
		await expect.element(maps()).not.toBeInTheDocument();
	});

	it('are offered with the full address, as the directory has them', async () => {
		render(DirectoryCardDisplay, {
			props: { directory: directory({ card_address: 'address', list_navigation: true }) }
		});

		await expect.element(maps()).toBeChecked();
	});

	it('appear when the full address is chosen', async () => {
		remote.setCardDisplay.mockResolvedValue({ success: true, status: 200 });
		render(DirectoryCardDisplay, { props: { directory: directory() } });

		await full().click();

		await expect.element(maps()).toBeVisible();
	});

	it('are saved on their own, leaving the address choice alone', async () => {
		remote.setCardDisplay.mockResolvedValue({ success: true, status: 200 });
		render(DirectoryCardDisplay, { props: { directory: directory({ card_address: 'address' }) } });

		await maps().click();

		expect(remote.setCardDisplay).toHaveBeenCalledWith({ uid: 'd1', list_navigation: true });
	});

	it('go back to off when the change is refused', async () => {
		remote.setCardDisplay.mockResolvedValue({ success: false, status: 403 });
		render(DirectoryCardDisplay, { props: { directory: directory({ card_address: 'address' }) } });

		await maps().click();

		await expect.element(maps()).not.toBeChecked();
		await expect.element(page.getByRole('alert')).toBeVisible();
	});
});

describe('DirectoryCardDisplay: the name and the label', () => {
	it('are shown together or not, as the directory has it', async () => {
		render(DirectoryCardDisplay, { props: { directory: directory({ card_name_and_label: true }) } });

		await expect.element(both()).toBeChecked();
	});

	it('are offered whether the cards show a link or the address', async () => {
		render(DirectoryCardDisplay, { props: { directory: directory({ card_address: 'link' }) } });

		await expect.element(both()).toBeVisible();
	});

	it('are saved on their own, leaving the place alone, and it says so', async () => {
		remote.setCardDisplay.mockResolvedValue({ success: true, status: 200 });
		render(DirectoryCardDisplay, { props: { directory: directory({ card_address: 'address' }) } });

		await both().click();

		expect(remote.setCardDisplay).toHaveBeenCalledWith({ uid: 'd1', card_name_and_label: true });
		await expect.element(page.getByTestId('card-name-and-label-saved')).toBeVisible();
	});

	it('go back to off when the change is refused', async () => {
		remote.setCardDisplay.mockResolvedValue({ success: false, status: 403 });
		render(DirectoryCardDisplay, { props: { directory: directory() } });

		await both().click();

		await expect.element(both()).not.toBeChecked();
		await expect.element(page.getByRole('alert')).toBeVisible();
	});

	it('go back to off when the call fails', async () => {
		remote.setCardDisplay.mockRejectedValue(new Error('network'));
		render(DirectoryCardDisplay, { props: { directory: directory() } });

		await both().click();

		await expect.element(both()).not.toBeChecked();
		await expect.element(page.getByRole('alert')).toBeVisible();
	});
});

describe('DirectoryCardDisplay: targets', () => {
	it('the choices are 44px high', async () => {
		render(DirectoryCardDisplay, { props: { directory: directory() } });

		await expect.element(link()).toBeVisible();
		const label = link().element().closest('label')!;
		expect(label.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
	});
});
