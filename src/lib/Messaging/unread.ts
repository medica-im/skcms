import type { InboxSummary } from './types';

/** The messages waiting across the inboxes a user reads. */
export function totalUnread(summaries: InboxSummary[] | null): number {
	if (!Array.isArray(summaries)) return 0;
	return summaries.reduce((sum, s) => sum + (Number.isFinite(s?.unread) ? s.unread : 0), 0);
}

export interface InboxEvent {
	inbox_uid: string;
	change: 'new' | 'changed' | 'removed';
}

/** What the backend pushed: which inbox changed, never what a message says. */
export function parseInboxEvent(raw: string): InboxEvent | null {
	try {
		const event = JSON.parse(raw);
		if (typeof event?.inbox_uid === 'string' && typeof event?.change === 'string') return event;
	} catch {
		// Not ours: left out.
	}
	return null;
}

/**
 * Whether to ask again now that the stream opened. Everything published while it was down
 * (a dropped network, a phone asleep, a backend restart) is lost, so each open after the
 * first one catches up; the first follows a page load that has just read everything.
 */
export function catchUpOnOpen(alreadyOpened: boolean): { opened: true; catchUp: boolean } {
	return { opened: true, catchUp: alreadyOpened };
}
