/**
 * « À corriger sur cette fiche » on a directory's entries, in the "Annuaires" page.
 *
 * The box of what an entry is missing follows the directory: off until a superuser ticks the
 * box, then it is shown to superusers only, to administrators and up, or to the entry's owner
 * or creator and up. Who sees it is meaningless while it is off, so the menu is greyed out until
 * the box is ticked, and ticking starts at the narrowest level: what the box did before it was a
 * setting. Saved at once; put back when the server refuses.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import '../../../app.postcss';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';

const remote = vi.hoisted(() => ({ setDirectoryQualityBox: vi.fn() }));
vi.mock('../../../directory.remote', () => remote);

import DirectoryQualityBox from './DirectoryQualityBox.svelte';
import type { DirectorySettings } from '#lib/interfaces/v2/directory.ts';

const directory = (quality_box: DirectorySettings['quality_box'] = 'off') =>
	({ uid: 'd2', name: 'cpts', quality_box }) as DirectorySettings;

const box = () => page.getByRole('checkbox', { name: /À corriger sur cette fiche/ });
const who = () => page.getByRole('combobox', { name: 'Visible dans la fiche par' });

beforeEach(() => remote.setDirectoryQualityBox.mockReset().mockResolvedValue({ success: true }));

describe('DirectoryQualityBox', () => {
	it('is off, and greys out who sees it, until the box is ticked', async () => {
		render(DirectoryQualityBox, { directory: directory('off') });

		await expect.element(box()).not.toBeChecked();
		await expect.element(who()).toBeDisabled();
	});

	it('offers three levels', async () => {
		render(DirectoryQualityBox, { directory: directory('administrator') });
		await expect.element(who()).toBeEnabled();

		const levels = Array.from((who().element() as HTMLSelectElement).options).map((o) => o.value);

		expect(levels).toEqual(['superuser', 'administrator', 'owner']);
	});

	it('shows the level a directory already has', async () => {
		render(DirectoryQualityBox, { directory: directory('owner') });

		await expect.element(box()).toBeChecked();
		await expect.element(who()).toHaveValue('owner');
	});

	it('starts at superusers only when ticked, and saves it', async () => {
		render(DirectoryQualityBox, { directory: directory('off') });
		await expect.element(box()).toBeEnabled();

		await box().click();

		expect(remote.setDirectoryQualityBox).toHaveBeenCalledWith({ uid: 'd2', quality_box: 'superuser' });
		await expect.element(who()).toBeEnabled();
		await expect.element(who()).toHaveValue('superuser');
	});

	it('saves another level at once', async () => {
		render(DirectoryQualityBox, { directory: directory('superuser') });
		await expect.element(who()).toBeEnabled();

		await who().selectOptions('owner');

		expect(remote.setDirectoryQualityBox).toHaveBeenCalledWith({ uid: 'd2', quality_box: 'owner' });
	});

	it('turns it off when unticked, and keeps the level for the next time', async () => {
		render(DirectoryQualityBox, { directory: directory('administrator') });
		await expect.element(box()).toBeEnabled();

		await box().click();
		expect(remote.setDirectoryQualityBox).toHaveBeenLastCalledWith({ uid: 'd2', quality_box: 'off' });
		await expect.element(who()).toBeDisabled();
		await expect.element(who()).toHaveValue('administrator');

		await box().click();
		expect(remote.setDirectoryQualityBox).toHaveBeenLastCalledWith({ uid: 'd2', quality_box: 'administrator' });
	});

	it('puts the choice back and says so when the server refuses', async () => {
		remote.setDirectoryQualityBox.mockResolvedValue({ success: false, status: 403 });
		render(DirectoryQualityBox, { directory: directory('off') });
		await expect.element(box()).toBeEnabled();

		await box().click();

		await expect.element(page.getByRole('alert')).toBeVisible();
		await expect.element(box()).not.toBeChecked();
	});
});
