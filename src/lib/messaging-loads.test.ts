/**
 * The messaging pages ask the backend for the signed-in user's own data: their requests have to
 * carry the session, or the backend serves an anonymous visitor (an empty Messagerie, a settings
 * page that answers 404). They go through the load's own fetch, with the session cookie set on
 * the request: on production that fetch is sent on to the backend by the handleFetch hook, which
 * keeps the session (apiFetch.test.ts).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/paths', () => ({ resolve: (path: string) => `/${path}` }));
vi.mock('#lib/utils/constants.ts', () => ({ variables: { BASE_URI: 'https://site.test' } }));

import { load as settingsLoad } from '../routes/(common)/web/settings/+page.server';
import { load as messagesLoad } from '../routes/(common)/web/messages/+page.server';

const SESSION = '__Secure-authjs.session-token';
const cookies = { getAll: () => [{ name: SESSION, value: 'jwe' }] };
const locals = { auth: async () => ({ user: { name: 'Jérôme' } }) };
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

/** The load's fetch, standing for the backend: it answers a request that carries the session, refuses any other. */
const backend = (answers: Record<string, unknown>) =>
	vi.fn(async (input: Request) => {
		const url = new URL(input.url);
		const signedIn = (input.headers.get('cookie') ?? '').includes(`${SESSION}=jwe`);
		if (!signedIn) return new Response('', { status: 401 });
		return url.pathname in answers ? json(answers[url.pathname]) : new Response('', { status: 404 });
	});

const run = (load: unknown, fetch: unknown) =>
	(load as (event: unknown) => Promise<Record<string, unknown>>)({
		url: new URL('https://site.test/web/x'),
		cookies,
		locals,
		fetch
	});

afterEach(() => vi.unstubAllGlobals());

describe('the settings page load', () => {
	it('reads the site settings with the user session', async () => {
		const settings = { settings: { retention_months: 12 }, contact_inbox: { uid: 'i1' }, readers: [] };

		const data = await run(settingsLoad, backend({ '/api/v2/site-settings': settings, '/api/v2/site-messages': [] }));

		expect(data.messaging).toEqual(settings);
	});
});

describe('the messages page load', () => {
	it('reads the inboxes and the messages with the user session', async () => {
		const inboxes = [{ inbox: { uid: 'i1', kind: 'user' }, unread: 0, unwanted: 0 }];

		const data = await run(messagesLoad, backend({ '/api/v2/me/inboxes': inboxes, '/api/v2/messages': [] }));

		expect(data.inboxes).toEqual(inboxes);
	});
});
