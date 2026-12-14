/**
 * The number beside « Messagerie »: the messages waiting across every inbox a
 * user reads. A message already read, deleted or held back as unwanted is not
 * waiting, and the backend leaves those out of each inbox's count.
 */
import { describe, expect, it } from 'vitest';
import { catchUpOnOpen, parseInboxEvent, totalUnread } from './unread';

const summary = (unread: number) => ({ unread, unwanted: 0, with_body: false, notify: true, entry: null, inbox: {} as never });

describe('the unread count', () => {
	it('adds up the inboxes the user reads', () => {
		expect(totalUnread([summary(2), summary(0), summary(5)])).toBe(7);
	});

	it('is zero when the user reads no inbox', () => {
		expect(totalUnread([])).toBe(0);
	});

	it('is zero for an answer that is not a list, rather than an error', () => {
		expect(totalUnread(null)).toBe(0);
		expect(totalUnread({ detail: 'x' } as never)).toBe(0);
	});

	it('ignores a count that is not a number', () => {
		expect(totalUnread([summary(3), { unread: 'x' } as never])).toBe(3);
	});
});


describe('a pushed inbox event', () => {
	it('says which inbox changed and how', () => {
		expect(parseInboxEvent('{"inbox_uid":"i1","change":"new"}')).toEqual({ inbox_uid: 'i1', change: 'new' });
	});

	it.each(['', 'not json', '[]', '{"inbox_uid":3,"change":"new"}', '{"change":"new"}', 'null'])(
		'is nothing when it is not that: %s',
		(raw) => {
			expect(parseInboxEvent(raw)).toBeNull();
		}
	);
});

describe('catching up after the stream was down', () => {
	it('is not needed the first time it opens: the page has just loaded', () => {
		expect(catchUpOnOpen(false)).toEqual({ opened: true, catchUp: false });
	});

	it('is needed every time it opens again: what was published meanwhile was lost', () => {
		expect(catchUpOnOpen(true)).toEqual({ opened: true, catchUp: true });
	});
});
