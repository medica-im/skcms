/**
 * Which personal messaging settings a user is offered, and what the dashboard says of them.
 *
 * A setting that does not apply is not offered: no entry form rows for a user who owns no
 * entry with an open form, no contact page row for someone who does not read it, and no
 * direct-message choices but the on/off switch once they are off.
 */
import { describe, expect, it } from 'vitest';
import { sections, summaryLines } from './personalSettings';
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

describe('the personal messaging settings offered', () => {
	it('offers direct messages with their email choices while they are on', () => {
		const offered = sections(direct(), [summary(MINE)]);

		expect(offered.direct).toEqual({ enabled: true, summary: summary(MINE) });
	});

	it('offers only the switch once direct messages are off', () => {
		const offered = sections(direct(false), [summary({ ...MINE, enabled: false })]);

		expect(offered.direct).toEqual({ enabled: false, summary: null });
	});

	it('offers nothing about direct messages on a site without them', () => {
		expect(sections(direct(true, false), [summary(MINE)]).direct).toBeNull();
		expect(sections(null, []).direct).toBeNull();
	});

	it('offers nothing about direct messages to someone who cannot have them', () => {
		expect(sections({ available: true, inbox: null, readers: [] }, []).direct).toBeNull();
	});

	it('offers one row per owned entry whose contact form is open', () => {
		const open = summary(inbox('e1', 'entry'), { entry: { effector: 'Marie Durand' } });
		const closed = summary(inbox('e2', 'entry', false));

		expect(sections(null, [open, closed]).entries).toEqual([open]);
	});

	it('offers no entry row to someone who owns none', () => {
		expect(sections(direct(), [summary(MINE)]).entries).toEqual([]);
	});

	it('offers the contact page to its readers only', () => {
		const site = summary(inbox('s', 'site'));

		expect(sections(null, [site]).site).toEqual(site);
		expect(sections(null, []).site).toBeNull();
	});
});

describe('what the dashboard says of the settings', () => {
	it('says nothing while everything is as it comes', () => {
		expect(summaryLines(direct(), [summary(MINE)])).toEqual([]);
	});

	it('says when direct messages are off', () => {
		expect(summaryLines(direct(false), [summary({ ...MINE, enabled: false })])).toEqual(['direct_off']);
	});

	it('says when no message reaches them by email any more', () => {
		const site = summary(inbox('s', 'site'), { notify: false });

		expect(summaryLines(direct(), [summary(MINE, { notify: false }), site])).toEqual(['email_off']);
	});

	it('does not say email is off while one place still emails them', () => {
		const site = summary(inbox('s', 'site'));

		expect(summaryLines(direct(), [summary(MINE, { notify: false }), site])).toEqual([]);
	});

	it('leaves out what is not offered when telling whether email is off', () => {
		const site = summary(inbox('s', 'site'), { notify: false });

		expect(summaryLines(direct(false), [summary({ ...MINE, enabled: false }), site])).toEqual([
			'direct_off',
			'email_off'
		]);
	});
});
