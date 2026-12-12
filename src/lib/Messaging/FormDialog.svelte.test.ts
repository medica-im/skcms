import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';

/**
 * The contact form of an entry or a user opens in an overlay that follows the history entry:
 * the back button, Esc and « Annuler » all close it, and what was typed is not dropped without
 * asking. A message that went closes it and says so beside the button.
 */

vi.mock('$app/state', async () => ({ page: (await import('./fakePage.svelte.ts')).fakePage }));
vi.mock('$app/navigation', async () => ({ pushState: (await import('./fakePage.svelte.ts')).fakePushState }));

import { fakeBack, fakePage } from './fakePage.svelte.ts';
import FormDialog from './FormDialog.svelte';

const props = { inboxUid: 'i1', triggerLabel: 'Écrire', heading: 'Écrire à Anne', signedIn: true, consent: false };

beforeEach(() => {
	fakePage.state = {};
	vi.spyOn(history, 'back').mockImplementation(fakeBack);
	vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ uid: 'm1' }), { status: 201 })));
});
afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

const opener = () => page.getByTestId('form-dialog-open');
const dialog = () => page.getByTestId('form-dialog');

describe('FormDialog', () => {
	it('shows only the button until it is pressed, then the form in an overlay', async () => {
		render(FormDialog, props);
		await expect.element(dialog()).not.toBeInTheDocument();

		await opener().click();

		await expect.element(dialog()).toBeVisible();
		await expect.element(page.getByRole('heading', { name: 'Écrire à Anne' })).toBeVisible();
	});

	it('closes when the history entry goes, as the back button does', async () => {
		render(FormDialog, props);
		await opener().click();
		await expect.element(dialog()).toBeVisible();

		fakeBack();

		await expect.element(dialog()).not.toBeInTheDocument();
	});

	it('cancels at once when nothing was typed', async () => {
		const ask = vi.spyOn(window, 'confirm');
		render(FormDialog, props);
		await opener().click();

		await page.getByRole('button', { name: /annuler/i }).click();

		expect(ask).not.toHaveBeenCalled();
		await expect.element(dialog()).not.toBeInTheDocument();
	});

	it('asks before dropping what was typed, and keeps the form when refused', async () => {
		const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
		render(FormDialog, props);
		await opener().click();
		await page.getByRole('textbox').first().fill('Bonjour');

		await page.getByRole('button', { name: /annuler/i }).click();

		expect(ask).toHaveBeenCalledOnce();
		await expect.element(dialog()).toBeVisible();
	});

	it('drops what was typed once confirmed', async () => {
		vi.spyOn(window, 'confirm').mockReturnValue(true);
		render(FormDialog, props);
		await opener().click();
		await page.getByRole('textbox').first().fill('Bonjour');

		await page.getByRole('button', { name: /annuler/i }).click();

		await expect.element(dialog()).not.toBeInTheDocument();
		await opener().click();
		await expect.element(page.getByRole('textbox').first()).toHaveValue('');
	});

	it('closes and confirms beside the button once the message went', async () => {
		render(FormDialog, props);
		await opener().click();
		await page.getByRole('textbox').first().fill('Bonjour');

		await page.getByRole('button', { name: /envoyer/i }).click();

		await expect.element(dialog()).not.toBeInTheDocument();
		await expect.element(page.getByTestId('form-dialog-sent')).toBeVisible();
	});
});
