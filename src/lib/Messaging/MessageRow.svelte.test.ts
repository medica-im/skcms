import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import MessageRow from './MessageRow.svelte';
import type { Message } from './types';

/**
 * A message in the list, as a mail client shows it.
 *
 * On a wide screen each message is one line (who, what it says, when) in a list over the open message,
 * and the sender's name is never cut: a long one wraps. On a phone the same message is a small card.
 */

const LONG = "Jean-Baptiste de la Tour d'Auvergne-Lauraguais";
const message = (over: Partial<Message> = {}): Message =>
	({
		uid: 'm1',
		inbox_uid: 'i1',
		org_uid: 'org',
		origin_kind: 'site',
		origin: { site: 'msp.example' },
		sender_user_uid: null,
		sender_role: null,
		sender_name: LONG,
		sender_email: 'jean@example.org',
		sender_phone: null,
		body: 'Bonjour, une question sur vos horaires du samedi.',
		links: [],
		status: 'new',
		quarantine_reason: null,
		created_at: '2026-12-11T14:30:00Z',
		...over
	}) as Message;

const nameBox = () => page.getByTestId('sender-badge').element().querySelector('span.break-words') as HTMLElement;

/** Nothing between the name and the row cuts it: no ellipsis, no hidden overflow. */
const notCut = (name: HTMLElement) => {
	const row = page.getByTestId('message-row').element();
	for (let node: HTMLElement | null = name; node && node !== row.parentElement; node = node.parentElement) {
		const style = getComputedStyle(node);
		expect(style.textOverflow, node.className).not.toBe('ellipsis');
		expect(['hidden', 'clip'], node.className).not.toContain(style.overflowX);
	}
};

describe('on a wide screen', () => {
	it('shows one line per message with the whole name, and the origin and the text beside it', async () => {
		await page.viewport(1280, 800);
		render(MessageRow, { message: message(), onselect: vi.fn() });

		await expect.element(page.getByTestId('message-origin')).toBeVisible();
		await expect.element(page.getByText('Bonjour, une question')).toBeVisible();
		const name = nameBox();
		expect(name.textContent).toContain(LONG);
		notCut(name);
		const row = page.getByTestId('message-row').element() as HTMLElement;
		expect(row.getBoundingClientRect().height).toBeLessThan(90);
	});

	it('marks an unverified sender in words', async () => {
		await page.viewport(1280, 800);
		render(MessageRow, { message: message(), onselect: vi.fn() });

		await expect.element(page.getByTestId('sender-badge')).toHaveTextContent('non vérifiée');
	});
});

describe('on a phone', () => {
	it('is a small card with the name, the origin and the text one under the other', async () => {
		await page.viewport(390, 844);
		render(MessageRow, { message: message(), onselect: vi.fn() });

		const row = page.getByTestId('message-row').element() as HTMLElement;
		const name = nameBox().getBoundingClientRect();
		const origin = (page.getByTestId('message-origin').element() as HTMLElement).getBoundingClientRect();
		expect(origin.top).toBeGreaterThan(name.bottom - 1);
		notCut(nameBox());
		expect(row.getBoundingClientRect().width).toBeLessThanOrEqual(390);
	});
});

describe('a message you sent', () => {
	it('names the recipient and shows where it stands, in place of the sender', async () => {
		await page.viewport(1280, 800);
		render(MessageRow, {
			message: message({ sender_user_uid: 'me', recipients: ['Paul Martin'], delivered_at: '2026-12-11T14:31:00Z' }),
			sent: true,
			onselect: vi.fn()
		});

		await expect.element(page.getByText('À : Paul Martin')).toBeVisible();
		await expect.element(page.getByTestId('receipt')).toHaveAttribute('data-state', 'delivered');
	});
});
