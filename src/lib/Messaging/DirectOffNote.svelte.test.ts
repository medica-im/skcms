import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import DirectOffNote from './DirectOffNote.svelte';
import '../../app.postcss';

/**
 * Turned off, direct messages are neither received nor sent, and nothing in the list says so:
 * the reader waits for messages that cannot come. A thin line on the landing screen says it,
 * and leads to the settings where it is turned back on.
 */
describe('DirectOffNote', () => {
	it('says direct messages are off, in a line that is not an alert', async () => {
		render(DirectOffNote);

		const note = page.getByTestId('direct-off-note');
		await expect.element(note).toHaveTextContent('Messages directs désactivés');
		await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
	});

	it('leads to the settings folder', async () => {
		render(DirectOffNote);

		await expect
			.element(page.getByTestId('direct-off-note').getByRole('link', { name: 'Réglages' }))
			.toHaveAttribute('href', '?folder=settings');
	});

	it('has a link to touch at 44px, and text of 16px', async () => {
		render(DirectOffNote);
		const note = page.getByTestId('direct-off-note').element();

		expect(note.querySelector('a')!.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
		expect(parseFloat(getComputedStyle(note).fontSize)).toBeGreaterThanOrEqual(16);
	});
});
