/**
 * The directory's entries reach only the pages that ask for them. Every page used to carry the
 * whole directory in its HTML (avatars, names, phones of every member), and search engines took
 * another member's photo for an entry with none of its own. A route that shows entries loads
 * them with this pair: the server load reads them with the visitor's session, the universal one
 * refetches them in the browser, where the role-scoped answer is the one that counts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({ browser: false }));
vi.mock('$app/env', () => env);
vi.mock('#lib/utils/appUrl', () => ({ APP_URL: 'https://api.test' }));

import { browserView, entriesServerLoad, entriesUniversalLoad, serverView } from './loadEntries.ts';

const ALICE = [{ name: 'Alice Martin' }];
const BOB = [{ name: 'Bob Durand' }];

const answering = (body: unknown, status = 200) =>
	vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
		new Response(JSON.stringify(body), { status })
	);

beforeEach(() => {
	env.browser = false;
	vi.spyOn(console, 'log').mockImplementation(() => {});
	vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
});

describe('the server half', () => {
	it('reads the entries with the visitor’s session, refreshed by app:entries', async () => {
		const fetch = answering(ALICE);
		vi.stubGlobal('fetch', fetch);
		const depends = vi.fn();
		const data = await entriesServerLoad({
			cookies: { get: () => 'token', getAll: () => [] },
			depends
		} as never);
		expect(data).toEqual({ entries: ALICE });
		expect(depends).toHaveBeenCalledWith('app:entries');
		const request = fetch.mock.calls[0][0] as unknown as Request;
		expect(new URL(request.url).pathname).toBe('/api/v2/entries');
	});
});

describe('the universal half', () => {
	const event = (fetch: typeof globalThis.fetch) =>
		({ fetch, data: { entries: ALICE, other: 1 }, depends: vi.fn() }) as never;

	it('hands the server’s entries on while rendering on the server', async () => {
		const fetch = answering(BOB);
		expect(await entriesUniversalLoad(event(fetch))).toEqual({ entries: ALICE, other: 1 });
		expect(fetch).not.toHaveBeenCalled();
	});

	it('refetches them in the browser of a production build', async () => {
		env.browser = true;
		vi.stubEnv('PROD', true);
		const fetch = answering(BOB);
		expect(await entriesUniversalLoad(event(fetch))).toEqual({ entries: BOB, other: 1 });
		expect(fetch).toHaveBeenCalledWith(
			expect.stringMatching(/\/api\/v2\/entries$/),
			expect.objectContaining({ credentials: 'include' })
		);
	});

	it('keeps the server’s entries when the browser’s refetch fails', async () => {
		env.browser = true;
		vi.stubEnv('PROD', true);
		expect(await entriesUniversalLoad(event(answering({}, 500)))).toEqual({
			entries: ALICE,
			other: 1
		});
	});
});

/**
 * A page that shows part of the directory carries that part only: the server load's data is
 * written into the HTML, so the reduction happens there, and the browser recomputes the same
 * view from its own refetch.
 */
describe('the view of a page', () => {
	const names = (entries: { name: string }[]) => entries.map((e) => e.name);

	it('is computed on the server from the visitor’s entries, refreshed by app:entries', async () => {
		vi.stubGlobal('fetch', answering(ALICE));
		const depends = vi.fn();
		const view = await serverView(
			{ cookies: { get: () => 'token', getAll: () => [] }, depends } as never,
			names as never
		);
		expect(view).toEqual(['Alice Martin']);
		expect(depends).toHaveBeenCalledWith('app:entries');
	});

	it('is the server’s while rendering on the server', async () => {
		const fetch = answering(BOB);
		const depends = vi.fn();
		expect(await browserView({ fetch, depends } as never, names as never, ['Alice Martin'])).toEqual([
			'Alice Martin'
		]);
		expect(fetch).not.toHaveBeenCalled();
		expect(depends).toHaveBeenCalledWith('app:entries', 'app:session');
	});

	it('is computed again from the browser’s refetch in a production build', async () => {
		env.browser = true;
		vi.stubEnv('PROD', true);
		const fetch = answering(BOB);
		expect(
			await browserView({ fetch, depends: vi.fn() } as never, names as never, ['Alice Martin'])
		).toEqual(['Bob Durand']);
	});

	it('stays the server’s when the browser’s refetch fails', async () => {
		env.browser = true;
		vi.stubEnv('PROD', true);
		expect(
			await browserView(
				{ fetch: answering({}, 500), depends: vi.fn() } as never,
				names as never,
				['Alice Martin']
			)
		).toEqual(['Alice Martin']);
	});
});
