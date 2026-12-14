import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';

/**
 * A member's own messaging settings, in the « Réglages » folder.
 *
 * For each place their messages come from, they choose whether an email tells them of a new
 * one (on until they turn it off), and while it does, whether it carries the message. Nothing
 * is offered that does not apply to them. Direct messages can be turned off altogether, which
 * stops sending as well as receiving; with them off, only the switch is left.
 */

const remote = vi.hoisted(() => ({ setReaderPrefs: vi.fn(), saveDirectInbox: vi.fn() }));
vi.mock('../../messaging.remote', () => remote);

import PersonalSettings from './PersonalSettings.svelte';
import type { Inbox, InboxSummary, PersonalInbox } from './types';

const inbox = (uid: string, kind: Inbox['kind'], enabled = true): Inbox => ({
	uid,
	kind,
	enabled,
	audience: 'public',
	org_uid: 'org'
});

const summary = (box: Inbox, prefs: Partial<InboxSummary> = {}): InboxSummary => ({
	inbox: box,
	unread: 0,
	unwanted: 0,
	with_body: false,
	notify: true,
	entry: null,
	...prefs
});

const MINE = inbox('mine', 'user');
const direct = (enabled = true, available = true): PersonalInbox => ({
	available,
	inbox: { ...MINE, enabled },
	readers: []
});

beforeEach(() => {
	remote.setReaderPrefs.mockReset().mockResolvedValue({ success: true, status: 204 });
	remote.saveDirectInbox.mockReset().mockResolvedValue({ success: true, status: 200 });
});

const show = (direct_: PersonalInbox | null, inboxes: InboxSummary[], onchanged = vi.fn()) => {
	render(PersonalSettings, { direct: direct_, inboxes, onchanged });
	return onchanged;
};

const within = (id: string) => page.getByTestId(id);

describe('PersonalSettings', () => {
	it('says when no setting applies', async () => {
		show(null, []);

		await expect.element(within('settings-nothing')).toBeVisible();
	});

	it('offers no entry forms to someone who owns no entry with an open form', async () => {
		show(null, [summary(inbox('e2', 'entry', false))]);

		await expect.element(within('settings-entries')).not.toBeInTheDocument();
	});

	it('offers one block per entry whose form is open, named by the entry', async () => {
		show(null, [
			summary(inbox('e1', 'entry'), { entry: { effector: 'Marie Durand', type: 'infirmière' } }),
			summary(inbox('e3', 'entry'), { entry: { effector: 'Cabinet Durand' } })
		]);

		const blocks = within('settings-entry');
		await expect.poll(() => blocks.elements().length).toBe(2);
		expect(blocks.elements().map((b) => b.querySelector('h4')?.textContent?.trim())).toEqual([
			'Marie Durand · infirmière',
			'Cabinet Durand'
		]);
	});

	it('offers the contact page to its readers', async () => {
		show(null, [summary(inbox('s', 'site'))]);

		await expect.element(within('settings-site').getByTestId('notify-email')).toBeChecked();
	});

	it('emails by default, and offers the message in it only while emailing', async () => {
		show(null, [summary(inbox('s', 'site'), { notify: false })]);
		const site = within('settings-site');

		await expect.element(site.getByTestId('notify-email')).not.toBeChecked();
		await expect.element(site.getByTestId('notify-with-body')).not.toBeInTheDocument();

		await site.getByTestId('notify-email').click();

		await expect.element(site.getByTestId('notify-with-body')).toBeVisible();
		expect(remote.setReaderPrefs).toHaveBeenCalledWith({ uid: 's', notify: true });
	});

	it('saves the choice to carry the message', async () => {
		show(null, [summary(inbox('s', 'site'))]);

		await within('settings-site').getByTestId('notify-with-body').click();

		expect(remote.setReaderPrefs).toHaveBeenCalledWith({ uid: 's', with_body: true });
	});

	it('puts a refused choice back and says so', async () => {
		remote.setReaderPrefs.mockResolvedValue({ success: false, status: 403 });
		show(null, [summary(inbox('s', 'site'))]);
		const email = within('settings-site').getByTestId('notify-email');

		await email.click();

		await expect.element(within('settings-site').getByRole('alert')).toBeVisible();
		await expect.element(email).toBeChecked();
	});

	it('offers direct messages with their email choices while they are on', async () => {
		show(direct(), [summary(MINE)]);
		const section = within('settings-direct');

		await expect.element(section.getByTestId('direct-enabled')).toBeChecked();
		await expect.element(section.getByTestId('notify-email')).toBeVisible();
	});

	it('leaves only the switch once direct messages are off, and says what that means', async () => {
		show(direct(false), [summary({ ...MINE, enabled: false })]);
		const section = within('settings-direct');

		await expect.element(section.getByTestId('direct-enabled')).not.toBeChecked();
		await expect.element(section.getByTestId('notify-email')).not.toBeInTheDocument();
		await expect.element(section.getByTestId('direct-off-help')).toBeVisible();
	});

	it('offers nothing about direct messages on a site without them', async () => {
		show(direct(true, false), [summary(MINE)]);

		await expect.element(within('settings-direct')).not.toBeInTheDocument();
	});

	it('turns direct messages off, then has the page read again', async () => {
		const onchanged = show(direct(), [summary(MINE)]);

		await within('direct-enabled').click();

		expect(remote.saveDirectInbox).toHaveBeenCalledWith({ enabled: false });
		await vi.waitFor(() => expect(onchanged).toHaveBeenCalled());
	});
});
