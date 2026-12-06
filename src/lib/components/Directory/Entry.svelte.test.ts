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
import { CARD_DISPLAY, type CardDisplay } from './cardDisplay.ts';
import type { Entry as EntryType } from '#lib/store/directoryStoreInterface.ts';
import '../../../app.postcss';

const state = vi.hoisted(() => ({
	navigation: true,
	cardAddress: 'address',
	category: 'cpts'
}));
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
				organization: { category: { name: state.category } },
				directory: {
					setting: { card_address: state.cardAddress, list_navigation: state.navigation }
				},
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
	facility: { uid: 'f1', slug: 'cabinet-martin', name: 'Cabinet Martin' },
	address: {
		street: '1 rue de la Paix',
		zip: '69003',
		city: 'Lyon',
		latitude: '45.76',
		longitude: '4.85',
		facility_uid: 'f1'
	}
} as unknown as EntryType;

const mount = (
	navigation: boolean,
	{ cardAddress = 'address', category = 'cpts', provided }: {
		cardAddress?: string;
		category?: string;
		/** What a directory page hands its cards, over the site's own setting. */
		provided?: CardDisplay;
	} = {}
) => {
	state.navigation = navigation;
	state.cardAddress = cardAddress;
	state.category = category;
	const context = new Map<unknown, unknown>([['addressFeature', writable(null)]]);
	if (provided) context.set(CARD_DISPLAY, () => provided);
	render(Entry, { props: { entry, displayAvatar: false }, context });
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

/**
 * What the card shows of the entry's place is the directory's setting, not the
 * organization's category: a CPTS can have a directory of links, a maison de santé
 * one of addresses.
 */
describe('Entry card, what it shows of the place', () => {
	const address = () => screen.getByText('1 rue de la Paix');
	const facilityLink = () => screen.getByRole('link', { name: 'Cabinet Martin' });
	const osm = () => screen.getByRole('button', { name: 'OSM' });

	it('links to the facility, with no address, when the directory says link', async () => {
		mount(true, { cardAddress: 'link' });
		await expect.element(facilityLink()).toBeInTheDocument();
		expect(address().elements()).toHaveLength(0);
		expect(osm().elements()).toHaveLength(0);
	});

	it('shows the address, with no link to the facility, when the directory says address', async () => {
		mount(false, { cardAddress: 'address' });
		await expect.element(address()).toBeInTheDocument();
		expect(facilityLink().elements()).toHaveLength(0);
	});

	it('does that on a CPTS site too: the category decides nothing', async () => {
		mount(false, { cardAddress: 'link', category: 'cpts' });
		await expect.element(facilityLink()).toBeInTheDocument();
		expect(address().elements()).toHaveLength(0);
	});

	it('shows the address on a site that is not a CPTS when the directory says address', async () => {
		mount(false, { cardAddress: 'address', category: 'msp' });
		await expect.element(address()).toBeInTheDocument();
	});

	it('shows the map buttons only with the address', async () => {
		mount(true, { cardAddress: 'address' });
		await expect.element(osm()).toBeInTheDocument();
	});

	it('takes the setting a directory page hands it over the site\'s own', async () => {
		mount(false, {
			cardAddress: 'address',
			provided: { card_address: 'link', list_navigation: false }
		});
		await expect.element(facilityLink()).toBeInTheDocument();
		expect(address().elements()).toHaveLength(0);
	});

	it('takes the sibling\'s map buttons too', async () => {
		mount(false, {
			cardAddress: 'link',
			provided: { card_address: 'address', list_navigation: true }
		});
		await expect.element(osm()).toBeInTheDocument();
	});

	it('shows a link when nothing says otherwise', async () => {
		state.cardAddress = undefined as unknown as string;
		render(Entry, {
			props: { entry, displayAvatar: false },
			context: new Map([['addressFeature', writable(null)]])
		});
		await expect.element(facilityLink()).toBeInTheDocument();
	});
});
