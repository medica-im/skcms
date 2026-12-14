import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';

/**
 * Answering a member's message in the app: a « Répondre » button opens an overlay, so the
 * message being read stays the page and the answer gets the reader's whole attention. The
 * overlay follows the history entry: the back button closes it and, on a phone, leaves the
 * message open. What was typed is not dropped without asking.
 */

const remote = vi.hoisted(() => ({ replyToMessage: vi.fn() }));
vi.mock('../../messaging.remote', () => remote);
vi.mock('$app/state', async () => ({ page: (await import('./fakePage.svelte.ts')).fakePage }));
vi.mock('$app/navigation', async () => ({ pushState: (await import('./fakePage.svelte.ts')).fakePushState }));

import { fakeBack, fakePage } from './fakePage.svelte.ts';
import ReplyDialog from './ReplyDialog.svelte';

const props = { uid: 'm1', name: 'Paul Bartoli', body: 'Pouvez-vous me rappeler demain ?' };

beforeEach(() => {
	fakePage.state = {};
	remote.replyToMessage.mockReset().mockResolvedValue({ success: true });
	vi.spyOn(history, 'back').mockImplementation(fakeBack);
});
afterEach(() => vi.restoreAllMocks());

const opener = () => page.getByTestId('reply-open');
const dialog = () => page.getByTestId('reply-dialog');
const answer = () => page.getByRole('textbox', { name: 'Votre réponse' });

describe('ReplyDialog', () => {
	it('shows a button, not a text area, until the reader chooses to answer', async () => {
		render(ReplyDialog, props);
		await expect.element(opener()).toBeVisible();
		await expect.element(dialog()).not.toBeInTheDocument();

		await opener().click();

		await expect.element(dialog()).toBeVisible();
		await expect.element(page.getByRole('heading', { name: 'Répondre à Paul Bartoli' })).toBeVisible();
		await expect.element(dialog().getByText(props.body)).toBeVisible();
	});

	it('sends the answer to the message, closes, and says it went', async () => {
		const replied = vi.fn();
		render(ReplyDialog, { ...props, onreplied: replied });
		await opener().click();
		await answer().fill('Oui, à 10 h.');

		await page.getByRole('button', { name: 'Envoyer la réponse' }).click();

		expect(remote.replyToMessage).toHaveBeenCalledWith({ uid: 'm1', body: 'Oui, à 10 h.' });
		await expect.element(dialog()).not.toBeInTheDocument();
		await expect.element(page.getByTestId('reply-sent')).toBeVisible();
		expect(replied).toHaveBeenCalledOnce();
	});

	it('keeps the answer and says so when it could not be sent', async () => {
		remote.replyToMessage.mockResolvedValue({ success: false });
		render(ReplyDialog, props);
		await opener().click();
		await answer().fill('Oui, à 10 h.');

		await page.getByRole('button', { name: 'Envoyer la réponse' }).click();

		await expect.element(page.getByRole('alert')).toBeVisible();
		await expect.element(answer()).toHaveValue('Oui, à 10 h.');
	});

	it('says to answer by email or phone when the member no longer receives direct messages', async () => {
		remote.replyToMessage.mockResolvedValue({ success: false, status: 409 });
		render(ReplyDialog, props);
		await opener().click();
		await answer().fill('Oui, à 10 h.');

		await page.getByRole('button', { name: 'Envoyer la réponse' }).click();

		await expect
			.element(page.getByRole('alert'))
			.toHaveTextContent('Cette personne ne reçoit plus de messages directs');
	});

	it('cannot send an empty answer', async () => {
		render(ReplyDialog, props);
		await opener().click();

		await expect.element(page.getByRole('button', { name: 'Envoyer la réponse' })).toBeDisabled();
	});

	it('asks before dropping what was typed, and keeps it when refused', async () => {
		const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
		render(ReplyDialog, props);
		await opener().click();
		await answer().fill('Oui');

		await page.getByRole('button', { name: 'Annuler' }).click();

		expect(ask).toHaveBeenCalledOnce();
		await expect.element(answer()).toHaveValue('Oui');
	});

	it('closes at once when nothing was typed', async () => {
		const ask = vi.spyOn(window, 'confirm');
		render(ReplyDialog, props);
		await opener().click();

		await page.getByRole('button', { name: 'Annuler' }).click();

		expect(ask).not.toHaveBeenCalled();
		await expect.element(dialog()).not.toBeInTheDocument();
	});

	it('on a phone, the back button closes the answer and leaves the message open', async () => {
		fakePage.state = { reading: true };
		render(ReplyDialog, props);
		await opener().click();
		await expect.element(dialog()).toBeVisible();

		fakeBack();

		await expect.element(dialog()).not.toBeInTheDocument();
		expect(fakePage.state).toEqual({ reading: true });
	});
});
