/**
 * What a directory's page calls itself, on the directory's settings page.
 *
 * Its heading and <title> (the santé mentale annuaire), apart from the
 * display name that tells directories apart in the back office. Blank removes
 * it, and the page falls back to the display name. Administrators change it as
 * superusers do; the button waits for a change, like the page's other forms.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import '../../../app.postcss';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';

const remote = vi.hoisted(() => ({ setTitle: vi.fn() }));
vi.mock('../../../directory.remote', () => remote);

import DirectoryTitle from './DirectoryTitle.svelte';
import type { DirectorySettings } from '#lib/interfaces/v2/directory.ts';

const directory = (overrides: Partial<DirectorySettings> = {}): DirectorySettings => ({
	uid: 'd1',
	name: 'cpts-lyon-3-sante-mentale',
	display_name: 'Annuaire santé mentale CPTS Lyon 3',
	title: null,
	owner: null,
	list_owner_entry: true,
	effector_types: [],
	main: false,
	minimum_role: 'staff',
	quality_box: 'off',
	card_address: 'link',
	list_navigation: false,
	...overrides
});

const field = () => page.getByRole('textbox', { name: 'Titre de la page' });
const save = () => page.getByRole('button', { name: 'Enregistrer' });

beforeEach(() => {
	remote.setTitle.mockReset();
});

describe('DirectoryTitle', () => {
	it('shows the title the directory has', async () => {
		render(DirectoryTitle, { props: { directory: directory({ title: 'annuaire santé mentale' }) } });

		await expect.element(field()).toHaveValue('annuaire santé mentale');
	});

	it('shows the display name the page falls back to when the directory has no title', async () => {
		render(DirectoryTitle, { props: { directory: directory() } });

		await expect.element(field()).toHaveValue('Annuaire santé mentale CPTS Lyon 3');
		await expect.element(save()).toBeDisabled();
	});

	it('is empty when there is neither a title nor a display name', async () => {
		render(DirectoryTitle, { props: { directory: directory({ display_name: null }) } });

		await expect.element(field()).toHaveValue('');
	});

	it('cannot be saved before anything changes', async () => {
		render(DirectoryTitle, { props: { directory: directory({ title: 'annuaire' }) } });

		await expect.element(field()).toBeEnabled();
		await expect.element(save()).toBeDisabled();
	});

	it('saves what was typed and says so', async () => {
		remote.setTitle.mockResolvedValue({ success: true, status: 200 });
		render(DirectoryTitle, { props: { directory: directory() } });

		await field().fill('annuaire santé mentale');
		await save().click();

		expect(remote.setTitle).toHaveBeenCalledWith({ uid: 'd1', title: 'annuaire santé mentale' });
		await expect.element(page.getByTestId('title-saved')).toBeVisible();
		await expect.element(save()).toBeDisabled();
	});

	it('sends a blank field as no title, and the field goes back to the display name', async () => {
		remote.setTitle.mockResolvedValue({ success: true, status: 200 });
		render(DirectoryTitle, { props: { directory: directory({ title: 'annuaire' }) } });

		await field().fill('');
		await save().click();

		expect(remote.setTitle).toHaveBeenCalledWith({ uid: 'd1', title: '' });
		await expect.element(field()).toHaveValue('Annuaire santé mentale CPTS Lyon 3');
		await expect.element(save()).toBeDisabled();
	});

	it('keeps what was typed and says so when it is refused', async () => {
		remote.setTitle.mockResolvedValue({ success: false, status: 403 });
		render(DirectoryTitle, { props: { directory: directory() } });

		await field().fill('annuaire');
		await save().click();

		await expect.element(page.getByRole('alert')).toBeVisible();
		await expect.element(field()).toHaveValue('annuaire');
		await expect.element(save()).toBeEnabled();
	});

	it('says so when the call itself fails', async () => {
		remote.setTitle.mockRejectedValue(new Error('network'));
		render(DirectoryTitle, { props: { directory: directory() } });

		await field().fill('annuaire');
		await save().click();

		await expect.element(page.getByRole('alert')).toBeVisible();
	});
});
