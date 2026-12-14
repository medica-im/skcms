/**
 * The folders of the Messagerie, as in a mail client: « Tous les messages », then one folder per
 * kind of inbox the reader has (Page contact, Fiches, Messages directs), each with its own
 * « Indésirables », then Envoyés and Réglages. Everything is listed by default; a folder only
 * narrows it. A folder exists only for what the reader has: no « Fiches » for someone who reads
 * no entry inbox. Held-back messages are kept apart per kind, so one kind's junk never hides
 * in another's folder.
 */
import { describe, expect, it } from 'vitest';
import { foldersFor, matches, parseFolder } from './folders';
import type { InboxSummary } from './types';

const summary = (kind: 'site' | 'entry' | 'user', unread = 0, unwanted = 0): InboxSummary =>
	({ inbox: { uid: kind, kind, enabled: true, audience: 'public', org_uid: 'o' }, unread, unwanted, with_body: false, notify: true, entry: null });

const params = (query: string) => new URLSearchParams(query);
const all = { folder: 'all', unwanted: false } as const;

describe('the folder in the address', () => {
	it.each(['all', 'contact', 'fiches', 'directs', 'sent', 'settings'])('%s is a folder', (name) => {
		expect(parseFolder(params(`folder=${name}`))).toEqual({ folder: name, unwanted: false });
	});

	it.each(['contact', 'fiches', 'directs'])('%s has its own Indésirables', (name) => {
		expect(parseFolder(params(`folder=${name}&unwanted=1`))).toEqual({ folder: name, unwanted: true });
	});

	it.each(['all', 'sent', 'settings'])('%s has no Indésirables: the flag is ignored', (name) => {
		expect(parseFolder(params(`folder=${name}&unwanted=1`)).unwanted).toBe(false);
	});

	it.each(['', 'folder=', 'folder=CONTACT', 'folder=x', 'tab=sent', 'tab=settings', 'filter=unwanted'])(
		'%s shows everything, so an old link still lands somewhere',
		(query) => {
			expect(parseFolder(params(query))).toEqual(all);
		}
	);
});

describe('what a folder keeps', () => {
	it.each([
		['contact', 'site', true],
		['contact', 'user', false],
		['fiches', 'entry', true],
		['fiches', 'site', false],
		['directs', 'user', true],
		['directs', 'entry', false]
	] as const)('%s keeps a %s message: %s', (folder, kind, kept) => {
		expect(matches(folder, { origin_kind: kind })).toBe(kept);
	});

	it.each(['all', 'sent', 'settings'] as const)('%s keeps every message', (folder) => {
		expect(matches(folder, { origin_kind: 'site' })).toBe(true);
		expect(matches(folder, { origin_kind: 'user' })).toBe(true);
	});
});

describe('the folders offered', () => {
	const keys = (list: ReturnType<typeof foldersFor>) => list.map((f) => `${f.key}${f.unwanted ? '/unwanted' : ''}`);

	it('lists everything, then each kind with its Indésirables, then Envoyés and Réglages', () => {
		const list = foldersFor([summary('site'), summary('entry'), summary('user')], all);

		expect(keys(list)).toEqual([
			'all',
			'contact',
			'contact/unwanted',
			'fiches',
			'fiches/unwanted',
			'directs',
			'directs/unwanted',
			'sent',
			'settings'
		]);
	});

	it('offers only what the reader has: a direct inbox alone gives Messages directs and its Indésirables', () => {
		expect(keys(foldersFor([summary('user')], all))).toEqual([
			'all',
			'directs',
			'directs/unwanted',
			'sent',
			'settings'
		]);
	});

	it('offers Envoyés and Réglages to someone with no inbox, and nothing to read', () => {
		expect(keys(foldersFor([], all))).toEqual(['sent', 'settings']);
	});

	it('counts unread per kind, the total for everything, and the held-back ones for Indésirables', () => {
		const list = foldersFor([summary('site', 2, 1), summary('entry', 3, 0), summary('user', 0, 4)], all);
		const count = (key: string, unwanted = false) => list.find((f) => f.key === key && f.unwanted === unwanted)?.count;

		expect(count('all')).toBe(5);
		expect(count('contact')).toBe(2);
		expect(count('fiches')).toBe(3);
		expect(count('directs')).toBe(0);
		expect(count('contact', true)).toBe(1);
		expect(count('directs', true)).toBe(4);
		expect(count('sent')).toBe(0);
	});

	it('adds up several inboxes of a kind: a member owning two entries reads them in one Fiches folder', () => {
		const list = foldersFor([summary('entry', 2, 1), summary('entry', 4, 2)], all);

		expect(list.find((f) => f.key === 'fiches' && !f.unwanted)?.count).toBe(6);
		expect(list.find((f) => f.key === 'fiches' && f.unwanted)?.count).toBe(3);
	});

	it('marks the folder being read, and only it', () => {
		const list = foldersFor([summary('site'), summary('user')], { folder: 'contact', unwanted: true });

		expect(list.filter((f) => f.current).map((f) => `${f.key}${f.unwanted ? '/unwanted' : ''}`)).toEqual([
			'contact/unwanted'
		]);
	});

	it('puts an Indésirables folder one level under its kind', () => {
		const list = foldersFor([summary('site')], all);

		expect(list.find((f) => f.key === 'contact' && !f.unwanted)?.depth).toBe(0);
		expect(list.find((f) => f.key === 'contact' && f.unwanted)?.depth).toBe(1);
	});

	it('links each folder by its own address, and everything by the bare one', () => {
		const list = foldersFor([summary('site')], all);
		const href = (key: string, unwanted = false) => list.find((f) => f.key === key && f.unwanted === unwanted)?.href;

		expect(href('all')).toBe('?');
		expect(href('contact')).toBe('?folder=contact');
		expect(href('contact', true)).toBe('?folder=contact&unwanted=1');
		expect(href('sent')).toBe('?folder=sent');
		expect(href('settings')).toBe('?folder=settings');
	});

	it('groups Envoyés and Réglages apart from the boxes that receive', () => {
		const list = foldersFor([summary('site')], all);

		expect(list.filter((f) => f.own).map((f) => f.key)).toEqual(['sent', 'settings']);
	});
});
