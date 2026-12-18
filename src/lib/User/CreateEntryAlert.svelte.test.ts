/**
 * The invitation to create an entry, shown to a signed-in user who has none.
 * Closing it keeps it away for a while only, since the user may well want an
 * entry later; the time is chosen by the page that mounts it.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../app.postcss';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';

const data = vi.hoisted(() => ({
	user: { uid: 'u1' } as { uid: string } | undefined,
	entries: [] as { owner?: string[]; creator?: string[] }[],
	dismissedAlerts: [] as string[]
}));

vi.mock('$app/state', () => ({ page: { data } }));
vi.mock('#lib/utils/base.ts', () => ({ base: () => '' }));

import CreateEntryAlert from './CreateEntryAlert.svelte';

const CTA = 'Créer votre entrée!';

const written: string[] = [];
const nativeCookie = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie')!;
Object.defineProperty(document, 'cookie', {
	configurable: true,
	get: () => nativeCookie.get!.call(document),
	set: (value: string) => {
		written.push(value);
		nativeCookie.set!.call(document, value);
	}
});

afterEach(() => {
	written.length = 0;
	document.cookie = 'dismissed-alert-create-entry=; Path=/; Max-Age=0';
	data.user = { uid: 'u1' };
	data.entries = [];
	data.dismissedAlerts = [];
});

describe('CreateEntryAlert', () => {
	it('invites a signed-in user without an entry to create one', async () => {
		render(CreateEntryAlert);

		await expect.element(page.getByRole('link', { name: CTA })).toBeVisible();
	});

	it('stays out for a visitor who is not signed in', async () => {
		data.user = undefined;
		render(CreateEntryAlert);

		await expect.element(page.getByRole('link', { name: CTA })).not.toBeInTheDocument();
	});

	it('stays out for a user who already owns an entry', async () => {
		data.entries = [{ owner: ['u1'] }];
		render(CreateEntryAlert);

		await expect.element(page.getByRole('link', { name: CTA })).not.toBeInTheDocument();
	});

	it('stays out while the user has it snoozed', async () => {
		data.dismissedAlerts = ['create-entry'];
		render(CreateEntryAlert);

		await expect.element(page.getByRole('link', { name: CTA })).not.toBeInTheDocument();
	});

	it('closes for 24 hours unless the page says otherwise', async () => {
		render(CreateEntryAlert);

		await page.getByRole('button').click();

		await expect.element(page.getByRole('link', { name: CTA })).not.toBeInTheDocument();
		expect(written).toContain(
			'dismissed-alert-create-entry=1; Path=/; Max-Age=86400; SameSite=Lax'
		);
	});

	it('closes for the time the page chose', async () => {
		render(CreateEntryAlert, { snoozeFor: 3 * 86400 });

		await page.getByRole('button').click();

		expect(written).toContain(
			'dismissed-alert-create-entry=1; Path=/; Max-Age=259200; SameSite=Lax'
		);
	});
});
