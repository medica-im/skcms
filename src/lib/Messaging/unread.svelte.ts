import { APP_URL } from '#lib/utils/appUrl.ts';
import { catchUpOnOpen, parseInboxEvent, totalUnread } from './unread';

let count = $state(0);
/** Bumped by every pushed change and every reconnection: a page that shows messages asks again. */
let version = $state(0);

/**
 * The number beside « Messagerie », shared by the menu, the dashboard and the
 * inbox. Only the browser ever sets it: on the server a module is shared by every
 * request, and one user's count must never reach another's page.
 */
export const unread = {
	get count() {
		return count;
	},
	get version() {
		return version;
	}
};

/** Asks the backend again. A failed request keeps the count already shown. */
export async function refreshUnread(): Promise<void> {
	try {
		const response = await fetch(`${APP_URL}/api/v2/me/inboxes`, { credentials: 'same-origin' });
		if (response.ok) count = totalUnread(await response.json());
	} catch {
		// Keep the number shown: a count that blinks to 0 on a network error says nothing.
	}
}

let source: EventSource | null = null;

/**
 * Listens for changes to the inboxes this user reads, so the number and the list update
 * the moment a message arrives. One stream per tab; the backend sends only that an inbox
 * changed (GET /api/v2/me/messages/events), and this asks again through the normal
 * endpoints, which decide who reads what. EventSource reconnects by itself, and each
 * reconnection asks again, since what was pushed meanwhile was lost.
 */
export function startLive(): () => void {
	if (!source) {
		let opened = false;
		const stream = new EventSource(`${APP_URL}/api/v2/me/messages/events`, { withCredentials: true });
		const changed = () => {
			version += 1;
			void refreshUnread();
		};
		stream.addEventListener('open', () => {
			const next = catchUpOnOpen(opened);
			opened = next.opened;
			if (next.catchUp) changed();
		});
		stream.addEventListener('inbox', (event) => {
			if (parseInboxEvent((event as MessageEvent).data)) changed();
		});
		source = stream;
	}
	return stopLive;
}

export function stopLive(): void {
	source?.close();
	source = null;
}
