import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import Receipt from './Receipt.svelte';

/**
 * The delivery line under a sent message: one quiet line, the latest step only, a short date.
 * « Envoyé » is not repeated once it was delivered or read: the later step says it already.
 */

const sentAt = '2025-12-11T09:05:00';
const message = (over: object = {}) => ({ created_at: sentAt, delivered_at: null, read_at: null, ...over });

describe('the delivery line of a sent message', () => {
	it('says sent while nothing else happened, with a short date', async () => {
		render(Receipt, { message: message(), full: true });

		await expect.element(page.getByTestId('receipt')).toHaveTextContent('Envoyé le 11 déc. 2025, 09:05');
		await expect.element(page.getByTestId('receipt')).toHaveAttribute('data-state', 'sent');
	});

	it('says only delivered once it was, without repeating sent', async () => {
		render(Receipt, { message: message({ delivered_at: '2025-12-11T09:10:00' }), full: true });

		const line = page.getByTestId('receipt');
		await expect.element(line).toHaveTextContent('Distribué le 11 déc. 2025, 09:10');
		await expect.element(line).not.toHaveTextContent('Envoyé');
	});

	it('says only read once it was, whatever came before', async () => {
		render(Receipt, {
			message: message({ delivered_at: '2025-12-11T09:10:00', read_at: '2025-12-11T10:00:00' }),
			full: true
		});

		const line = page.getByTestId('receipt');
		await expect.element(line).toHaveTextContent('Lu le 11 déc. 2025, 10:00');
		await expect.element(line).not.toHaveTextContent('Distribué');
		await expect.element(line).toHaveAttribute('data-state', 'read');
	});

	it('is one line, not a list of steps', async () => {
		render(Receipt, { message: message({ read_at: '2025-12-11T10:00:00' }), full: true });

		expect(document.querySelectorAll('[data-testid="receipt"]').length).toBe(1);
		expect(document.querySelectorAll('li').length).toBe(0);
	});
});
