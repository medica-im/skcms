/**
 * A load's fetch of the backend's /api/v1 or /api/v2 on the app's own origin.
 *
 * In production the backend is served at the app's own origin, behind the same nginx. SvelteKit
 * answers a load's same-origin fetch itself instead of going to the network, so these requests
 * have to be sent on explicitly, with the visitor's session: without it the backend serves an
 * anonymous visitor, the Messagerie empty and its settings a 404 for a superuser, 2026-12-13.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleApiFetch } from './apiFetch';

const network = vi.fn(async (_request: Request) => new Response('{}', { status: 200 }));
const kit = vi.fn(async (_request: Request) => new Response('kit', { status: 200 }));

afterEach(() => {
	vi.unstubAllGlobals();
	network.mockClear();
	kit.mockClear();
});

const VISITOR_COOKIE = '__Secure-authjs.session-token=jwe; theme=wintry';

const call = (request: Request, page = 'https://site.test/web/settings') => {
	vi.stubGlobal('fetch', network);
	const event = { url: new URL(page), request: new Request(page, { headers: { cookie: VISITOR_COOKIE } }) };
	return handleApiFetch({ event, request, fetch: kit } as never);
};

const sent = () => network.mock.calls[0][0];

describe('a load’s fetch of the backend on the app’s own origin', () => {
	it.each(['v1', 'v2'])('goes to the network at the same address, /api/%s', async (version) => {
		await call(new Request(`https://site.test/api/${version}/site-settings?a=1`));

		expect(kit).not.toHaveBeenCalled();
		expect(sent().url).toBe(`https://site.test/api/${version}/site-settings?a=1`);
	});

	it('carries the visitor’s cookie when the load set none', async () => {
		await call(new Request('https://site.test/api/v2/me/inboxes'));

		expect(sent().headers.get('cookie')).toBe(VISITOR_COOKIE);
	});

	it('keeps the cookie the load set', async () => {
		await call(
			new Request('https://site.test/api/v2/me/inboxes', {
				headers: { cookie: '__Secure-authjs.session-token=jwe' }
			})
		);

		expect(sent().headers.get('cookie')).toBe('__Secure-authjs.session-token=jwe');
	});

	it('carries no cookie when the load asked for none', async () => {
		await call(new Request('https://site.test/api/v2/entries', { credentials: 'omit' }));

		expect(sent().headers.has('cookie')).toBe(false);
	});

	it('sends a write with its method and body', async () => {
		await call(
			new Request('https://site.test/api/v2/messages', { method: 'POST', body: '{"a":1}' })
		);

		expect(sent().method).toBe('POST');
		expect(await sent().text()).toBe('{"a":1}');
	});

	it.each([
		['the app’s own API routes', 'https://site.test/api/avatar/me'],
		['a page', 'https://site.test/web/messages'],
		['another origin', 'https://other.test/api/v2/entries']
	])('leaves %s to SvelteKit', async (_what, url) => {
		await call(new Request(url));

		expect(network).not.toHaveBeenCalled();
		expect(kit).toHaveBeenCalledOnce();
	});
});
