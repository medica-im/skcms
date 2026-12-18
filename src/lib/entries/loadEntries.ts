/**
 * The directory's entries, loaded by each page that shows them, never by a layout: a layout's
 * data reaches every page below it. See loadEntries.test.ts for why.
 *
 * A page that shows the whole directory, or a signed-in tool, returns the list:
 *
 *   +page.server.ts   export { entriesServerLoad as load } from '#lib/entries/loadEntries.ts';
 *   +page.ts          export { entriesUniversalLoad as load } from '#lib/entries/loadEntries.ts';
 *
 * A page that shows part of it returns that part only, computed by one view function in both
 * halves: serverView in +page.server.ts, browserView in +page.ts.
 */
import { browser } from '$app/env';
import type { Cookies } from '@sveltejs/kit';
import { getEntries } from '#lib/api.ts';
import { ORIGIN } from '#lib/utils/origin.ts';
import type { Entry } from '#lib/store/directoryStoreInterface.ts';
import type { Fetch } from '#lib/interfaces/fetch.ts';

type ServerEvent = { cookies: Cookies; depends: (...deps: `${string}:${string}`[]) => void };
type UniversalEvent = {
	fetch: Fetch;
	data: Record<string, unknown> | null;
	depends: (...deps: `${string}:${string}`[]) => void;
};

/** globalThis.fetch, not the event's: its same-origin check does not see TLS ended by a proxy. */
export const serverEntries = (cookies: Cookies): Promise<Entry[]> =>
	getEntries(globalThis.fetch, cookies);

/** Asked again in the browser: the server's copy comes back empty on staging. */
export async function browserEntries(fetch: Fetch): Promise<Entry[] | undefined> {
	try {
		const response = await fetch(`${ORIGIN}/api/v2/entries`, {
			credentials: 'include',
			method: 'GET',
			headers: { 'content-type': 'application/json' }
		});
		if (!response.ok) throw new Error(`Response status: ${response.status}`);
		return (await response.json()) as Entry[];
	} catch (error) {
		console.error('There was an error while retrieving entries in the browser', (error as Error).message);
	}
}

export async function entriesServerLoad({ cookies, depends }: ServerEvent) {
	depends('app:entries');
	return { entries: await serverEntries(cookies) };
}

/** `app:session` too: signing in or out changes which avatars the API sends. */
export async function entriesUniversalLoad({ fetch, data, depends }: UniversalEvent) {
	depends('app:entries', 'app:session');
	const entries = browser && import.meta.env.PROD ? await browserEntries(fetch) : undefined;
	return { ...data, entries: entries || (data?.entries as Entry[] | undefined) };
}

/** The part of the directory a page shows, for its server load to return instead of the list. */
export async function serverView<T>(
	{ cookies, depends }: ServerEvent,
	view: (entries: Entry[]) => T | Promise<T>
): Promise<T> {
	depends('app:entries');
	return view(await serverEntries(cookies));
}

/** The same view in the page's universal load: recomputed from the browser's refetch. */
export async function browserView<T>(
	{ fetch, depends }: Omit<UniversalEvent, 'data'>,
	view: (entries: Entry[]) => T | Promise<T>,
	server: T
): Promise<T> {
	depends('app:entries', 'app:session');
	const entries = browser && import.meta.env.PROD ? await browserEntries(fetch) : undefined;
	return entries ? view(entries) : server;
}
