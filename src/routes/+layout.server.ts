import { error, isHttpError } from '@sveltejs/kit';
import { isGatewayFailure, unreachableMessage } from '#lib/Web/Clone/peerStatus.ts';
import { ORIGIN } from '#lib/utils/origin.ts';
import { authReq } from '#lib/utils/request.ts';
import { getEntries } from '#lib/api.ts';
import { getSituationsV2 } from '#lib/store/directoryStore.ts';
import { getOpenGraph } from '#lib/store/openGraphStore.ts';
import { DISMISSED_COOKIE, parseDismissed, snoozedIds } from '#lib/Alert/dismissed.ts';
import type { Organization } from '#lib/interfaces/organization.ts';
import type { LayoutServerLoad } from './$types';
import type { User } from '#lib/interfaces/user.interface.ts';
import type { Labels } from '#lib/interfaces/label.interace.ts';
import type { Directory } from '#lib/interfaces/directory.interface.ts';

export const load: LayoutServerLoad = async ({ locals, cookies, fetch, depends }) => {
	depends('app:entries');

	// A visitor with no session is always answered 401, so they are not asked.
	// The session is read from the cookie, with no round trip.
	const getUser = async (session: Promise<unknown>): Promise<User | undefined> => {
		if (!(await session)) return;
		try {
			const response = await fetch(authReq(`${ORIGIN}/api/v2/users/me`, 'GET', cookies));
			// With a session, a 401 means the backend turned it down: expired, or signed
			// with a secret it does not know.
			if (response.status === 401) {
				console.warn('The backend rejected the session of a signed-in user (401 on /users/me)');
				return;
			}
			if (!response.ok) {
				throw new Error(`Response status: ${response.status}`);
			}
			const user = await response.json();
			console.log('user layout.server.ts', user);
			return user;
		} catch (error: any) {
			console.error(
				'There was an error while retrieving user from layout.server.ts',
				error.message
			);
		}
	};

	const getJson = async <T>(url: string, what: string): Promise<T | undefined> => {
		try {
			const response = await fetch(url, {
				credentials: 'include',
				method: 'GET',
				headers: { 'content-type': 'application/json' }
			});
			// A proxy with no server behind it: every page would go on to fail on
			// the missing data, in a way that names nothing (2026-11-23, a stopped
			// dev backend showed as "reading 'google_calendar_id'").
			if (isGatewayFailure(response.status)) {
				error(503, unreachableMessage(new URL(ORIGIN).host, response.status));
			}
			if (!response.ok) {
				throw new Error(`Response status: ${response.status}`);
			}
			return (await response.json()) as T;
		} catch (e: any) {
			if (isHttpError(e)) throw e;
			console.error(`${what} from layout.server.ts ${e.message}`);
		}
	};

	const directoryAndSituations = getJson<Directory>(
		`${ORIGIN}/api/v2/directory`,
		'directory'
	).then(async (directory) => ({
		directory,
		// globalThis.fetch, not SvelteKit's event fetch, for the same reason as
		// entries below: the event fetch's same-origin check compares against the
		// scheme Vite itself sees, which does not account for TLS terminated by a
		// proxy in front of it.
		situations: directory?.inputField.situation
			? await getSituationsV2(globalThis.fetch)
			: undefined
	}));

	const sessionRequest = locals.auth();

	const [user, entries, organization, { directory, situations }, labels, openGraph, session] =
		await Promise.all([
			getUser(sessionRequest),
			// here retrieving entries with auth works with http://localhost and pnpm run dev
			getEntries(globalThis.fetch, cookies),
			getJson<Organization>(`${ORIGIN}/api/v2/organization`, 'organization'),
			directoryAndSituations,
			getJson<Labels>(`${ORIGIN}/api/v2/effector-type-labels`, 'labels'),
			// Here, on the server only, so the browser never asks for the card itself.
			getOpenGraph(fetch),
			sessionRequest
		]);

	return {
		user: user,
		session: session,
		organization: organization,
		directory: directory,
		entries: entries,
		labels: labels,
		openGraph: openGraph,
		situations: situations,
		dismissedAlerts: [
			...parseDismissed(cookies.get(DISMISSED_COOKIE)),
			...snoozedIds(cookies.getAll())
		],
		// What the page was actually rendered with, so the theme switcher can
		// start on it. The `theme` cookie is HttpOnly and unreadable from the
		// browser, which is why this has to travel in the payload.
		theme: locals.theme
	};
};
