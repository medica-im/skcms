import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';

/**
 * The owner's setting of an entry's contact form.
 *
 * Who may write is meaningless while the form is off, so the choice is greyed out until the box
 * is ticked, and what was chosen is kept when it is unticked. Only two audiences are offered:
 * everyone, or the team. « Administrators only » makes no sense for a professional's form, and
 * an entry stored that way reads as the team until its owner saves.
 */

const remote = vi.hoisted(() => ({ saveEntryInbox: vi.fn() }));
vi.mock('../../messaging.remote', () => remote);
vi.mock('$app/state', () => ({ page: { data: { session: { user: {} } } } }));

import EntryContactForm from './EntryContactForm.svelte';

const answers = (inbox: { enabled: boolean; audience: string } | null, available = true) => {
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string) => {
			const body = String(url).endsWith('/contact-inbox')
				? { uid: null, open: false }
				: { available, inbox: inbox && { uid: 'i1', kind: 'entry', org_uid: 'o', ...inbox }, readers: [] };
			return new Response(JSON.stringify(body), { status: 200 });
		})
	);
};

beforeEach(() => remote.saveEntryInbox.mockReset());
afterEach(() => vi.unstubAllGlobals());

const menu = () => page.getByTestId('entry-audience');
const box = () => page.getByRole('checkbox');

describe('EntryContactForm settings', () => {
	it('greys out who may write while the form is off, and says why', async () => {
		answers({ enabled: false, audience: 'public' });
		render(EntryContactForm, { entryUid: 'e1', editMode: true });

		await expect.element(menu()).toBeDisabled();
		await expect.element(page.getByTestId('entry-audience-hint')).toBeVisible();
	});

	it('lets the owner choose once the box is ticked, and the hint goes', async () => {
		answers({ enabled: false, audience: 'public' });
		render(EntryContactForm, { entryUid: 'e1', editMode: true });
		await expect.element(menu()).toBeDisabled();

		await box().click();

		await expect.element(menu()).toBeEnabled();
		await expect.element(page.getByTestId('entry-audience-hint')).not.toBeInTheDocument();
	});

	it('offers everyone or the team, and nothing for administrators only', async () => {
		answers({ enabled: true, audience: 'public' });
		render(EntryContactForm, { entryUid: 'e1', editMode: true });
		await expect.element(menu()).toBeEnabled();

		const options = Array.from((menu().element() as HTMLSelectElement).options).map((o) => o.value);

		expect(options).toEqual(['public', 'staff']);
	});

	it('keeps the chosen audience when the box is unticked and ticked again', async () => {
		answers({ enabled: true, audience: 'staff' });
		render(EntryContactForm, { entryUid: 'e1', editMode: true });
		await expect.element(menu()).toHaveValue('staff');

		await box().click();
		await box().click();

		await expect.element(menu()).toHaveValue('staff');
	});

	it('reads an entry stored as administrators only as the team', async () => {
		answers({ enabled: true, audience: 'administrator' });
		render(EntryContactForm, { entryUid: 'e1', editMode: true });

		await expect.element(menu()).toHaveValue('staff');
	});

	it('saves the two choices together', async () => {
		answers({ enabled: false, audience: 'public' });
		remote.saveEntryInbox.mockResolvedValue({ success: true, status: 200 });
		render(EntryContactForm, { entryUid: 'e1', editMode: true });
		await expect.element(menu()).toBeDisabled();

		await box().click();
		await menu().selectOptions('staff');
		await page.getByRole('button', { name: 'Enregistrer' }).click();

		expect(remote.saveEntryInbox).toHaveBeenCalledWith({ entry: 'e1', enabled: true, audience: 'staff' });
	});
});
