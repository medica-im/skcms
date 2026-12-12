import { APP_URL } from '#lib/utils/appUrl.ts';
import type { ContactInbox } from './types';

const CLOSED: ContactInbox = { uid: null, open: false };

/**
 * The site's contact inbox, as this visitor may write to it. `fetcher` carries their session:
 * a load's own `fetch`, or one that forwards the cookies. Never throws: a contact page shows
 * without its form rather than failing.
 */
export async function loadContactInbox(fetcher: (url: string) => Promise<Response>): Promise<ContactInbox> {
	const url = `${APP_URL}/api/v2/contact-inbox`;
	try {
		const response = await fetcher(url);
		if (response.ok) return (await response.json()) as ContactInbox;
		console.error(`contact inbox: ${url} answered ${response.status}`);
	} catch (error) {
		console.error(`contact inbox: ${url} unreachable`, error);
	}
	return CLOSED;
}
