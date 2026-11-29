/**
 * An entry's card in the list is one link to the entry, stretched over the card (the name's
 * ::after covers it). A click anywhere on the card opens the entry, except on the controls the
 * card holds: they sit above the cover and keep their own destinations.
 *
 * On a CPTS site the card also carries the address and, where the directory asks for it, an OSM
 * and a Google Maps button. They are tested here, in a mounted card, rather than in the
 * address-book feature: the worker sites are not CPTS sites and hold no coordinates.
 * The point is found at the control's centre and asked what is there, as a click would.
 */
import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page as screen } from 'vitest/browser';
import { writable } from 'svelte/store';
import Entry from './Entry.svelte';
import type { Entry as EntryType } from '#lib/store/directoryStoreInterface.ts';
import '../../../app.postcss';

const state = vi.hoisted(() => ({ navigation: true }));
// `invalidate` is the phone controls' (edit mode), mounted with the card.
vi.mock('$app/navigation', () => ({
	goto: vi.fn(),
	invalidate: vi.fn(),
	afterNavigate: vi.fn(),
	beforeNavigate: vi.fn(),
	onNavigate: vi.fn()
}));
vi.mock('$app/paths', () => ({ resolve: (path: string) => `/${path}` }));
vi.mock('#lib/utils/appUrl.ts', () => ({ APP_URL: '', PUBLIC_URL: 'https://site.test' }));
vi.mock('$app/state', () => ({
	page: {
		get data() {
			return {
				organization: { category: { name: 'cpts' } },
				directory: { setting: { list_navigation: state.navigation } },
				entries: []
			};
		}
	}
}));

const entry = {
	uid: 'e1',
	entrySlug: 'jeanne-martin',
	name: 'Jeanne Martin',
	active: true,
	effector_type: { name: 'infirmière', label: 'infirmière' },
	phones: [],
	tags: [],
	address: {
		street: '1 rue de la Paix',
		zip: '69003',
		city: 'Lyon',
		latitude: '45.76',
		longitude: '4.85',
		facility_uid: 'f1'
	}
} as unknown as EntryType;

const mount = (navigation: boolean) => {
	state.navigation = navigation;
	render(Entry, {
		props: { entry, displayAvatar: false },
		context: new Map([['addressFeature', writable(null)]])
	});
};

// What a click at the control's centre would reach.
const hitAt = (element: Element) => {
	const box = element.getBoundingClientRect();
	return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
};

const card = () => document.querySelector<HTMLElement>('[data-testid="entry-card"]')!;
const entryLink = () => card().querySelector<HTMLAnchorElement>('a[href="/e/jeanne-martin"]')!;

describe('Entry card', () => {
	it('is one link to the entry, named after it', async () => {
		mount(false);
		await expect.element(screen.getByRole('link', { name: 'Jeanne Martin' })).toBeInTheDocument();
		expect(card().querySelectorAll('a[href="/e/jeanne-martin"]')).toHaveLength(1);
	});

	it('opens the entry from the address text, which is not a control', async () => {
		mount(false);
		await expect.element(screen.getByText('1 rue de la Paix')).toBeInTheDocument();
		expect(hitAt(screen.getByText('1 rue de la Paix').element())).toBe(entryLink());
	});

	it('keeps the OSM button clickable above the cover', async () => {
		mount(true);
		const osm = screen.getByRole('button', { name: 'OSM' }).element();
		const link = osm.closest('a')!;
		expect(link.href).toContain('openstreetmap.org');
		expect(hitAt(osm)?.closest('a')).toBe(link);
	});

	it('keeps the Google Maps button clickable above the cover', async () => {
		mount(true);
		const maps = screen.getByRole('button', { name: 'Google Maps' }).element();
		const link = maps.closest('a')!;
		expect(link.href).toContain('google.com/maps');
		expect(hitAt(maps)?.closest('a')).toBe(link);
	});

	it('shows no map buttons when the directory does not ask for them', async () => {
		mount(false);
		await expect.element(screen.getByText('1 rue de la Paix')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'OSM' }).elements()).toHaveLength(0);
	});
});
