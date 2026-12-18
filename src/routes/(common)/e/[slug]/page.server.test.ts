/**
 * An entry's page carries no other member's data. Every page used to carry the whole directory
 * (names, photos, phones), and search engines showed another member's photo as the photo of an
 * entry with none of its own. A signed-in editor still gets the list, to pick the entry's
 * organizations: search engines are never signed in.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/utils/constants.ts', () => ({ variables: { BASE_URI: 'https://api.test' } }));
vi.mock('#lib/utils/appUrl', () => ({ APP_URL: 'https://api.test' }));
vi.mock('$app/paths', () => ({ resolve: (path: string) => `/${path}` }));

import { load } from './+page.server.ts';

const UNIPA = { uid: 'unipa', entrySlug: 'unipa-syndicat', memberships: [] };
const NAJAR = { uid: 'najar', entrySlug: 'najar-ipa-95', memberships: ['unipa'] };
const CHEVALIER = { uid: 'chevalier', entrySlug: 'chevalier-ipa-45', memberships: ['unipa'] };
const DIRECTORY = [UNIPA, NAJAR, CHEVALIER];

const backend = vi.fn(async (input: RequestInfo | URL) => {
	const path = new URL(input instanceof Request ? input.url : String(input)).pathname;
	if (path === '/api/v2/entries') return Response.json(DIRECTORY);
	if (path === '/api/v2/fullentries/slug/najar-ipa-95')
		return Response.json({ uid: 'najar', memberships: ['unipa'], owner: null, creator: null });
	return Response.json([]);
});

const event = (user?: { role: string }) =>
	({
		params: { slug: 'najar-ipa-95' },
		url: new URL('https://unipa.test/annuaire/e/najar-ipa-95'),
		cookies: { get: () => undefined, getAll: () => [] },
		depends: () => {},
		fetch: backend,
		parent: async () => ({ user })
	}) as never;

beforeEach(() => {
	vi.stubGlobal('fetch', backend);
	vi.spyOn(console, 'log').mockImplementation(() => {});
	vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('an entry page’s server data', () => {
	it('carries, for a visitor, the entries the page shows and no other', async () => {
		const data = (await load(event())) as Record<string, unknown>;
		expect(data).not.toHaveProperty('entries');
		expect(data.memberships).toEqual([UNIPA]);
		expect(data.affiliates).toEqual([]);
		expect(data.listed).toEqual(NAJAR);
		expect(JSON.stringify(data)).not.toContain('chevalier');
	});

	it('carries the whole list for a signed-in editor, to pick the entry’s organizations', async () => {
		const data = (await load(event({ role: 'staff' }))) as Record<string, unknown>;
		expect(data.entries).toEqual(DIRECTORY);
	});
});
