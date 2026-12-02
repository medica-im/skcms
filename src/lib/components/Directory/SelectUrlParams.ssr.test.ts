/**
 * The type and commune selectors rendered on the server with a mangled filter
 * in the URL. Crawlers and people follow whatever links they find, and a
 * `?types=abc` that threw answered 500 for the whole directory page.
 */
import { describe, it, expect, vi } from 'vitest';
import { render } from 'svelte/server';
import { writable } from 'svelte/store';
import SelectCategoriesR from './SelectCategoriesR.svelte';
import SelectCommunesR from './SelectCommunesR.svelte';
import { IPA } from '#lib/store/directoryStore.fixtures.ts';

const query = vi.hoisted(() => ({ search: '' }));

vi.mock('$app/state', () => ({
	page: {
		get data() {
			return { directory: { setting: { path: '/annuaire' } } };
		},
		get url() {
			return new URL(`https://dev.unipa.fr/annuaire/${query.search}`);
		}
	}
}));
vi.mock('$app/navigation', () => ({ goto: vi.fn() }));

const context = () =>
	new Map<string, unknown>([
		['selectCategories', writable<string[]>([])],
		['selCatVal', writable(null)],
		['selectFacility', writable(null)],
		['directoryRedirect', writable(false)],
		['selectedCommunesUids', writable<string[]>([])],
		['selectedCommunesChoices', writable(null)]
	]);

const communeOf = [{ uid: 'c1', name: 'Joué-lès-Tours' }] as never;

describe.each(['?types=abc', '?types=5', '?types={"a":1}'])('with %s in the URL', (search) => {
	it('renders the type selector with no type chosen', () => {
		query.search = search;
		const { body } = render(SelectCategoriesR, { props: { categoryOf: [IPA] }, context: context() });
		expect(body).toBeTruthy();
	});
});

describe.each(['?communes=abc', '?communes=5', '?communes={"a":1}'])('with %s in the URL', (search) => {
	it('renders the commune selector with no commune chosen', () => {
		query.search = search;
		const { body } = render(SelectCommunesR, { props: { communeOf }, context: context() });
		expect(body).toBeTruthy();
	});
});
