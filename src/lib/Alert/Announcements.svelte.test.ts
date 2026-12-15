/**
 * A site's dated announcements: one is a plain banner, several share one place
 * as a slider, and each can be closed for good.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../app.postcss';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';

vi.mock('$app/state', () => ({ page: { data: { dismissedAlerts: ['closed-before'] } } }));

import Announcements from './Announcements.svelte';
import type { Announcement } from './announcements';

const announcement = (id: string, until = '2999-01-01T00:00:00Z'): Announcement => ({
	id,
	title: `Titre ${id}`,
	message: `Message ${id}`,
	until: new Date(until),
	href: `/${id}`,
	action: `Action ${id}`
});

afterEach(() => {
	document.cookie = 'dismissed-alerts=; Path=/; Max-Age=0';
	vi.restoreAllMocks();
});

describe('Announcements', () => {
	it('renders nothing when no announcement is current', async () => {
		render(Announcements, {
			items: [announcement('ended', '2000-01-01T00:00:00Z'), announcement('closed-before')]
		});

		await expect.element(page.getByText('Titre ended')).not.toBeInTheDocument();
		await expect.element(page.getByText('Titre closed-before')).not.toBeInTheDocument();
	});

	it('shows a single announcement as a plain banner, with its link', async () => {
		render(Announcements, { items: [announcement('one')] });

		await expect.element(page.getByRole('heading', { name: 'Titre one' })).toBeVisible();
		await expect.element(page.getByText('Message one')).toBeVisible();
		await expect.element(page.getByRole('link', { name: 'Action one' })).toHaveAttribute('href', '/one');
		await expect.element(page.getByRole('button', { name: 'Annonce suivante' })).not.toBeInTheDocument();
	});

	it('shows several announcements one at a time, in a slider', async () => {
		render(Announcements, { items: [announcement('first'), announcement('second')] });

		await expect.element(page.getByRole('heading', { name: 'Titre first' })).toBeVisible();
		await expect.element(page.getByRole('heading', { name: 'Titre second' })).not.toBeInTheDocument();

		await page.getByRole('button', { name: 'Annonce suivante' }).click();

		await expect.element(page.getByRole('heading', { name: 'Titre second' })).toBeVisible();
		await expect.element(page.getByRole('heading', { name: 'Titre first' })).not.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: 'Annonce 2 sur 2' }))
			.toHaveAttribute('aria-current', 'true');
	});

	it('goes straight to the announcement whose dot is chosen', async () => {
		render(Announcements, {
			items: [announcement('first'), announcement('second'), announcement('third')]
		});

		await page.getByRole('button', { name: 'Annonce 3 sur 3' }).click();

		await expect.element(page.getByRole('heading', { name: 'Titre third' })).toBeVisible();
	});

	it('leaves a plain banner when one of two is closed, and keeps the closing', async () => {
		vi.spyOn(window, 'confirm').mockReturnValue(true);
		render(Announcements, { items: [announcement('first'), announcement('second')] });

		await page.getByRole('button', { name: 'Fermer' }).click();

		await expect.element(page.getByRole('heading', { name: 'Titre second' })).toBeVisible();
		await expect.element(page.getByRole('heading', { name: 'Titre first' })).not.toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Annonce suivante' })).not.toBeInTheDocument();
		expect(document.cookie).toContain('dismissed-alerts=closed-before,first');
	});
});
