import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';

/**
 * The folder list: one link per folder, the one being read marked, unread counts beside the
 * folders that have any, « Indésirables » indented under its kind, and Envoyés and Réglages
 * apart from the boxes that receive.
 */

import Folders from './Folders.svelte';
import { foldersFor, type Place } from './folders';
import type { InboxSummary } from './types';

const summary = (kind: 'site' | 'entry' | 'user', unread = 0, unwanted = 0): InboxSummary =>
	({ inbox: { uid: kind, kind, enabled: true, audience: 'public', org_uid: 'o' }, unread, unwanted, with_body: false, notify: true, entry: null });

const folders = (current: Place = { folder: 'all', unwanted: false }) =>
	foldersFor([summary('site', 2, 1), summary('user', 0, 0)], current);

describe('Folders', () => {
	it('names every folder and links it by its own address', async () => {
		render(Folders, { folders: folders() });

		await expect.element(page.getByRole('link', { name: /Tous les messages/ })).toHaveAttribute('href', '?');
		await expect.element(page.getByRole('link', { name: /Page contact/ })).toHaveAttribute('href', '?folder=contact');
		await expect
			.element(page.getByRole('link', { name: /Messages directs/ }))
			.toHaveAttribute('href', '?folder=directs');
		await expect.element(page.getByRole('link', { name: /Envoyés/ })).toHaveAttribute('href', '?folder=sent');
		await expect.element(page.getByRole('link', { name: /Réglages/ })).toHaveAttribute('href', '?folder=settings');
	});

	it('gives each kind its own Indésirables', async () => {
		render(Folders, { folders: folders() });

		const unwanted = page.getByRole('link', { name: /Indésirables/ });
		expect(unwanted.elements()).toHaveLength(2);
		await expect.element(unwanted.first()).toHaveAttribute('href', '?folder=contact&unwanted=1');
		await expect.element(unwanted.last()).toHaveAttribute('href', '?folder=directs&unwanted=1');
	});

	it('marks the folder being read, and only it', async () => {
		render(Folders, { folders: folders({ folder: 'contact', unwanted: true }) });

		const current = page.getByRole('link').elements().filter((link) => link.getAttribute('aria-current') === 'page');

		expect(current).toHaveLength(1);
		expect(current[0].getAttribute('href')).toBe('?folder=contact&unwanted=1');
	});

	it('shows a count only where there is something to read', async () => {
		render(Folders, { folders: folders() });

		await expect.element(page.getByRole('link', { name: /Page contact/ })).toHaveTextContent('2');
		await expect.element(page.getByRole('link', { name: /Messages directs/ }).getByTestId('folder-count')).not.toBeInTheDocument();
	});

	it('tells the pick to its owner, so a drawer can close', async () => {
		const picked: string[] = [];
		const stay = (event: Event) => event.preventDefault();
		document.addEventListener('click', stay);
		render(Folders, { folders: folders(), onpick: (href: string) => picked.push(href) });

		await page.getByRole('link', { name: /Page contact/ }).click();
		document.removeEventListener('click', stay);

		expect(picked).toEqual(['?folder=contact']);
	});
});
