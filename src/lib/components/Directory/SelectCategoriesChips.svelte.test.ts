/**
 * The type chips a directory shows in place of the type selector once a situation is picked
 * (dev.annuaire.medica.im/?situation=…). One chip per type the situation reaches, named by the
 * type's short label (« kiné », « IPA »), and one for all types. A chip filters by its type in
 * the address, as every directory filter does, so the choice survives a reload and a shared link.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page as screen, userEvent } from 'vitest/browser';
import { get, writable } from 'svelte/store';
import SelectCategoriesChips from './SelectCategoriesChips.svelte';
import { categorizedFullFilteredEffectorsF } from '#lib/store/directoryStore.ts';
import { DOCTOR, NURSE, PHYSIO, makeEntry } from '#lib/store/directoryStore.fixtures.ts';
import type { Type } from '#lib/store/directoryStoreInterface.ts';

const nav = vi.hoisted(() => ({ goto: vi.fn() }));
vi.mock('$app/navigation', () => nav);
const state = vi.hoisted(() => ({
	page: { data: { entries: [] as unknown[] }, url: new URL('https://dev.annuaire.medica.im/') }
}));
vi.mock('$app/state', () => state);

/** A type with no short label of its own. */
const UNLABELLED: Type = { ...PHYSIO, raw_label: null } as Type;

const ENTRIES = [
	makeEntry({ uid: 'n1', type: NURSE }),
	makeEntry({ uid: 'n2', type: NURSE }),
	makeEntry({ uid: 'n3', type: NURSE }),
	makeEntry({ uid: 'd1', type: DOCTOR }),
	makeEntry({ uid: 'p1', type: UNLABELLED }),
	makeEntry({ uid: 'p2', type: UNLABELLED })
];

const network = vi.fn(async () => new Response('[]'));

beforeEach(() => {
	network.mockClear();
	vi.stubGlobal('fetch', network);
});

afterEach(() => {
	vi.unstubAllGlobals();
	nav.goto.mockClear();
});

function mount(search = '', entries = ENTRIES) {
	state.page.data.entries = entries;
	state.page.url = new URL(`https://dev.annuaire.medica.im/${search}`);
	const selectCategories = writable<string[]>([]);
	render(SelectCategoriesChips, {
		props: { rCFFE: categorizedFullFilteredEffectorsF(entries) },
		context: new Map<string, unknown>([['selectCategories', selectCategories]])
	});
	return { selectCategories };
}

const chips = () => screen.getByTestId('category-chip');
const chipNamed = (label: string) => chips().filter({ hasText: label });
const all = () => screen.getByTestId('category-chip-all');
/** The address the last click went to. */
const wentTo = () => new URL(nav.goto.mock.lastCall![0], 'https://dev.annuaire.medica.im');

describe('the type chips', () => {
	it('offer one chip per type, the rarest first, each named by its short label', async () => {
		mount();
		await expect.element(chipNamed('MG')).toBeVisible();
		expect(chips().elements().map((c) => c.textContent?.trim())).toEqual(['MG', 'kinesitherapeute', 'IDE']);
	});

	it('ask the network for nothing: the labels come with the entries', async () => {
		mount();
		await expect.element(chipNamed('MG')).toBeVisible();
		expect(network).not.toHaveBeenCalled();
	});

	it('name a type with no short label by its name', async () => {
		mount();
		await expect.element(chipNamed(PHYSIO.name)).toBeVisible();
	});

	it('filter by the chosen type in the address, keeping the situation', async () => {
		mount('?situation=s1');
		await userEvent.click(chipNamed('IDE'));
		expect(wentTo().searchParams.get('types')).toBe(JSON.stringify([NURSE.uid]));
		expect(wentTo().searchParams.get('situation')).toBe('s1');
		expect(nav.goto.mock.lastCall![1]).toEqual({ reset: false });
	});

	it('mark the type in the address as chosen, and only it', async () => {
		mount(`?types=${encodeURIComponent(JSON.stringify([NURSE.uid]))}`);
		await expect.element(chipNamed('IDE')).toHaveClass('variant-filled');
		expect(chipNamed('IDE').element().querySelector('svg')).not.toBeNull();
		await expect.element(chipNamed('MG')).toHaveClass('variant-soft');
		await expect.element(all()).toHaveClass('variant-soft');
	});

	it('take the type in the address as the selection', async () => {
		const { selectCategories } = mount(`?types=${encodeURIComponent(JSON.stringify([NURSE.uid]))}`);
		await expect.poll(() => get(selectCategories)).toEqual([NURSE.uid]);
	});

	it('drop the filter when the chosen chip is clicked again, keeping the situation', async () => {
		mount(`?situation=s1&types=${encodeURIComponent(JSON.stringify([NURSE.uid]))}`);
		await userEvent.click(chipNamed('IDE'));
		expect(nav.goto.mock.lastCall![0]).toBe('/?situation=s1');
	});

	it('leave no empty query behind when the type was the only filter', async () => {
		mount(`?types=${encodeURIComponent(JSON.stringify([NURSE.uid]))}`);
		await userEvent.click(chipNamed('IDE'));
		expect(nav.goto.mock.lastCall![0]).toBe('/');
	});

	it('offer all types, chosen while no type is', async () => {
		mount();
		await expect.element(all()).toHaveTextContent('Toutes catégories');
		await expect.element(all()).toHaveClass('variant-filled');
	});

	it('drop the filter from « all types »', async () => {
		mount(`?situation=s1&types=${encodeURIComponent(JSON.stringify([DOCTOR.uid]))}`);
		await userEvent.click(all());
		expect(nav.goto.mock.lastCall![0]).toBe('/?situation=s1');
	});

	it('offer no « all types » when the situation reaches a single type', async () => {
		mount('', [makeEntry({ uid: 'n1', type: NURSE })]);
		await expect.element(chipNamed('IDE')).toBeVisible();
		await expect.element(all()).not.toBeInTheDocument();
	});

	it('show a placeholder, and no chip, before the types are known', async () => {
		state.page.data.entries = ENTRIES;
		render(SelectCategoriesChips, {
			props: { rCFFE: undefined as never },
			context: new Map<string, unknown>([['selectCategories', writable<string[]>([])]])
		});
		await expect.poll(() => document.querySelector('.placeholder')).not.toBeNull();
		expect(chips().elements()).toHaveLength(0);
	});
});
