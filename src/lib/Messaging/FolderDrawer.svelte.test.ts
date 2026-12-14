import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';

/**
 * On a phone the folders are a drawer from the left, opened by a hamburger beside the name of
 * the folder being read. The drawer follows the history entry: the back button closes it.
 * Choosing a folder first goes back out of the drawer's entry, then opens the folder as a page of
 * its own: back then really returns to the folder read before, with its messages. Replacing the
 * drawer's entry instead left the address right and the list of the folder just left.
 */

const nav = vi.hoisted(() => ({ goto: vi.fn(), stateWhenOpened: [] as string[] }));
vi.mock('$app/state', async () => ({ page: (await import('./fakePage.svelte.ts')).fakePage }));
vi.mock('$app/navigation', async () => {
	const fake = await import('./fakePage.svelte.ts');
	return {
		pushState: fake.fakePushState,
		goto: async (href: string) => {
			nav.goto(href);
			nav.stateWhenOpened.push(JSON.stringify(fake.fakePage.state));
		}
	};
});

import { fakeBack, fakePage } from './fakePage.svelte.ts';
import FolderDrawer from './FolderDrawer.svelte';
import { foldersFor, type Place } from './folders';
import type { InboxSummary } from './types';

const summary = (kind: 'site' | 'entry' | 'user', unread = 0, unwanted = 0): InboxSummary =>
	({ inbox: { uid: kind, kind, enabled: true, audience: 'public', org_uid: 'o' }, unread, unwanted, with_body: false, notify: true, entry: null });

const props = (place: Place = { folder: 'contact', unwanted: false }) => ({
	folders: foldersFor([summary('site', 2), summary('user')], place),
	title: 'Page contact'
});

beforeEach(() => {
	fakePage.state = {};
	nav.goto.mockReset();
	nav.stateWhenOpened.length = 0;
	vi.spyOn(history, 'back').mockImplementation(fakeBack);
});
afterEach(() => vi.restoreAllMocks());

const opener = () => page.getByTestId('folders-open');
const drawer = () => page.getByTestId('folder-drawer');

describe('FolderDrawer', () => {
	it('shows the hamburger and the folder being read, not the folders', async () => {
		render(FolderDrawer, props());

		await expect.element(opener()).toBeVisible();
		await expect.element(opener()).toHaveAccessibleName('Ouvrir les dossiers');
		await expect.element(page.getByText('Page contact')).toBeVisible();
		await expect.element(drawer()).not.toBeInTheDocument();
	});

	it('opens on the hamburger with every folder in it', async () => {
		render(FolderDrawer, props());

		await opener().click();

		await expect.element(drawer()).toBeVisible();
		await expect.element(drawer().getByRole('link', { name: /Tous les messages/ })).toBeVisible();
		await expect.element(drawer().getByRole('link', { name: /Réglages/ })).toBeVisible();
	});

	it('closes with the back button', async () => {
		render(FolderDrawer, props());
		await opener().click();
		await expect.element(drawer()).toBeVisible();

		fakeBack();

		await expect.element(drawer()).not.toBeInTheDocument();
	});

	it('closes on a tap beside it, on the backdrop', async () => {
		render(FolderDrawer, props());
		await opener().click();
		const dialog = document.querySelector('dialog') as HTMLDialogElement;

		dialog.click();

		await expect.element(drawer()).not.toBeInTheDocument();
	});

	it('closes on Esc', async () => {
		render(FolderDrawer, props());
		await opener().click();
		const dialog = document.querySelector('dialog') as HTMLDialogElement;

		dialog.dispatchEvent(new Event('cancel', { cancelable: true }));

		await expect.element(drawer()).not.toBeInTheDocument();
	});

	it('leaves the drawer by going back, then opens the folder as a page of its own', async () => {
		fakePage.state = { reading: false };
		render(FolderDrawer, props());
		await opener().click();

		await page.getByRole('link', { name: /Messages directs/ }).click();

		await vi.waitFor(() => expect(nav.goto).toHaveBeenCalledWith('?folder=directs'));
		expect(nav.stateWhenOpened).toEqual([JSON.stringify({ reading: false })]);
		await expect.element(drawer()).not.toBeInTheDocument();
	});
});
