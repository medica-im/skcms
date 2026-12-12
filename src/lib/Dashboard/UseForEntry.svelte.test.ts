import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';

/**
 * Offering a user's own picture to the entries they own.
 *
 * Only owners are offered the choice (the dashboard passes the entries they own,
 * never those they merely created), one button per entry, and each answers for
 * itself: one entry's refusal says nothing about another's success.
 */

const remote = vi.hoisted(() => ({ useMyPictureForEntry: vi.fn() }));
vi.mock('../../profile.remote', () => remote);
vi.mock('$app/navigation', () => ({ invalidate: vi.fn() }));

import UseForEntry from './UseForEntry.svelte';

const entries = [
	{ uid: 'e1', name: 'Marie Durand' },
	{ uid: 'e2', name: 'Cabinet du Centre' }
];

beforeEach(() => remote.useMyPictureForEntry.mockReset());

describe('UseForEntry', () => {
	it('offers nothing when the user owns no entry', async () => {
		render(UseForEntry, { entries: [] });

		await expect.element(page.getByTestId('use-for-entry')).not.toBeInTheDocument();
	});

	it('offers one button per owned entry, named after it', async () => {
		render(UseForEntry, { entries });

		await expect.element(page.getByRole('button', { name: 'Utiliser pour Marie Durand' })).toBeVisible();
		await expect.element(page.getByRole('button', { name: 'Utiliser pour Cabinet du Centre' })).toBeVisible();
	});

	it('uses the picture for the chosen entry only, and says so', async () => {
		remote.useMyPictureForEntry.mockResolvedValue({ success: true, status: 200 });
		render(UseForEntry, { entries });

		await page.getByRole('button', { name: 'Utiliser pour Marie Durand' }).click();

		expect(remote.useMyPictureForEntry).toHaveBeenCalledTimes(1);
		expect(remote.useMyPictureForEntry).toHaveBeenCalledWith({ entry: 'e1' });
		await expect.element(page.getByText('Photo de la fiche mise à jour.')).toBeVisible();
	});

	it('says an entry could not be changed without touching the others', async () => {
		remote.useMyPictureForEntry
			.mockResolvedValueOnce({ success: false, status: 403 })
			.mockResolvedValueOnce({ success: true, status: 200 });
		render(UseForEntry, { entries });

		await page.getByRole('button', { name: 'Utiliser pour Marie Durand' }).click();
		await page.getByRole('button', { name: 'Utiliser pour Cabinet du Centre' }).click();

		await expect.element(page.getByText("La photo de la fiche n'a pas pu être changée.")).toBeVisible();
		await expect.element(page.getByText('Photo de la fiche mise à jour.')).toBeVisible();
	});
});
