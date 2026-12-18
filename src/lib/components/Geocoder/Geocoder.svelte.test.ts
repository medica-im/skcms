/**
 * The geocoder when the address service fails.
 *
 * api-adresse.data.gouv.fr is a public service we don't run; it answered
 * 504 on dev.unipa.fr (29 Sep 2026) and the page showed nothing at all -- the
 * error went to the console only, and an empty list looks like a broken
 * layout. A failure must be said under the field, and forgotten once a
 * search works again.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import '../../../app.postcss';
import { render } from 'vitest-browser-svelte';
import { page, userEvent, type Locator } from 'vitest/browser';
import { writable } from 'svelte/store';
import * as m from '$msgs';

vi.mock('$app/state', () => ({
	page: { url: new URL('https://example.org/'), data: {} }
}));
vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('../Directory/context', () => {
	const addressFeature = writable(null);
	const inputAddress = writable(null);
	return {
		getAddressFeature: () => addressFeature,
		getGeoInputAddress: () => inputAddress
	};
});

import Geocoder from './Geocoder.svelte';
import { getAddressFeature, getGeoInputAddress } from '../Directory/context';

const answering = (status: number, body: unknown = { features: [] }) =>
	vi.fn(async () => new Response(JSON.stringify(body), { status }));

beforeEach(() => {
	getAddressFeature().set(null);
	getGeoInputAddress().set(null);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

/**
 * Types `text` until `done` holds, by fill rather than click or type.
 *
 * Firefox keeps a single keyboard focus for content inside iframes across the
 * parallel test files, and withholds focus events from a window that is not
 * focused: under load a fill now and then left the text in the field with no
 * search behind it. fill sets the value and fires input, and is safe to repeat.
 */
const searchUntil = (text: string, done: () => boolean) =>
	expect
		.poll(
			async () => {
				if (!done()) await userEvent.fill(page.getByRole('searchbox'), text);
				return done();
			},
			{ interval: 200, timeout: 10_000 }
		)
		.toBe(true);

const shows = (locator: Locator) => () => locator.query() !== null;
const hides = (locator: Locator) => () => locator.query() === null;

describe('Geocoder, with a notice', () => {
	it('shows it only once the field is used', async () => {
		await render(Geocoder, { limitToZip: false, notice: 'Corrige une erreur.' });
		await expect.element(page.getByText('Corrige une erreur.')).not.toBeInTheDocument();

		await page.getByRole('searchbox').click();

		await expect.element(page.getByText('Corrige une erreur.')).toBeVisible();
	});

	it('shows nothing when it has none', async () => {
		await render(Geocoder, { limitToZip: false });

		await page.getByRole('searchbox').click();

		await expect.element(page.getByTestId('geocoder-notice')).not.toBeInTheDocument();
	});
});

const address = (street: string, city: string, context: string) => ({
	type: 'Feature',
	geometry: { type: 'Point', coordinates: [0, 0] },
	properties: { housenumber: '1', street, name: `1 ${street}`, city, postcode: '00000', context }
});

describe('Geocoder, for a commune whose name is shared by several departments', () => {
	const homonyms = {
		features: [
			address('Rue du Moulin', 'Châteauvieux', "41, Loir-et-Cher, Centre-Val de Loire"),
			address('Rue des Alpes', 'Châteauvieux', "05, Hautes-Alpes, Provence-Alpes-Côte d'Azur"),
			address('Rue du Var', 'Châteauvieux', "83, Var, Provence-Alpes-Côte d'Azur")
		]
	};

	it('offers only the addresses of the given department', async () => {
		vi.stubGlobal('fetch', answering(200, homonyms));
		await render(Geocoder, { commune: 'Châteauvieux', departmentCode: '05', limitToZip: false });

		await searchUntil('1 rue', shows(page.getByText('1 Rue des Alpes')));

		await expect.element(page.getByText('1 Rue du Moulin')).not.toBeInTheDocument();
		await expect.element(page.getByText('1 Rue du Var')).not.toBeInTheDocument();
	});

	it('offers every homonym when no department is given', async () => {
		vi.stubGlobal('fetch', answering(200, homonyms));
		await render(Geocoder, { commune: 'Châteauvieux', limitToZip: false });

		await searchUntil('1 rue', shows(page.getByText('1 Rue du Moulin')));

		await expect.element(page.getByText('1 Rue des Alpes')).toBeVisible();
	});
});

describe('Geocoder, when the address service fails', () => {
	it('says so when the service answers an error', async () => {
		vi.stubGlobal('fetch', answering(504));
		await render(Geocoder, { limitToZip: false });

		await searchUntil('2 rue de Andelaroche', shows(page.getByRole('alert')));

		await expect
			.element(page.getByRole('alert'))
			.toHaveTextContent(m.ADDRESSBOOK_GEOCODER_UNAVAILABLE());
	});

	it('says so when the service cannot be reached', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => {
				throw new TypeError('Failed to fetch');
			})
		);
		await render(Geocoder, { limitToZip: false });

		await searchUntil('2 rue de Andelaroche', shows(page.getByRole('alert')));
	});

	it('forgets the failure once a search works again', async () => {
		const fetchFn = answering(504);
		vi.stubGlobal('fetch', fetchFn);
		await render(Geocoder, { limitToZip: false });
		await searchUntil('2 rue de Andelaroche', shows(page.getByRole('alert')));

		fetchFn.mockImplementation(
			async () => new Response(JSON.stringify({ features: [] }), { status: 200 })
		);

		await searchUntil('2 rue de Andelaroches', hides(page.getByRole('alert')));
	});
});
