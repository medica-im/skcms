import { describe, it, expect } from 'vitest';
import type { MapData } from '#lib/interfaces/mapData.interface.ts';
import { framingOf, pointsKey } from './framing';

/**
 * Where the camera goes for the markers a map holds.
 *
 * The directory's map is mounted once and then handed a new list of entries
 * each time a filter changes. The camera used to be computed at mount only, so
 * a narrower list left the map zoomed out over places that no longer had a
 * marker, and a wider one could leave a marker outside the frame. MapLibre.svelte
 * now asks for a new framing whenever the set of points changes; this is what
 * it asks.
 */

const point = (lat: number, lng: number, zoom?: number): MapData => ({
	latLng: [lat, lng],
	zoom,
	popup: null
});

const LE_PORTEL = point(50.7128, 1.5809);
const MARSEILLE = point(43.2965, 5.3698);

describe('framingOf', () => {
	it('frames several places by the box that holds them all', () => {
		expect(framingOf([LE_PORTEL, MARSEILLE])).toEqual({
			kind: 'bounds',
			bounds: [1.5809, 43.2965, 5.3698, 50.7128]
		});
	});

	it('frames one place by itself at its own zoom', () => {
		expect(framingOf([point(50.7128, 1.5809, 17)])).toEqual({
			kind: 'point',
			lngLat: [1.5809, 50.7128],
			zoom: 17
		});
	});

	it('falls back to zoom 15 for a place with none', () => {
		expect(framingOf([LE_PORTEL])).toMatchObject({ kind: 'point', zoom: 15 });
	});

	// A box of no size cannot be fitted: the camera would zoom as far as it goes.
	it('treats many markers on one place as one place', () => {
		expect(framingOf([LE_PORTEL, { ...LE_PORTEL }, { ...LE_PORTEL }])).toEqual({
			kind: 'point',
			lngLat: [1.5809, 50.7128],
			zoom: 15
		});
	});

	it('leaves the camera alone when there is nothing to show', () => {
		expect(framingOf([])).toBeNull();
	});

	it('keeps the home marker in the frame when it is given', () => {
		const home: [number, number] = [4.85, 45.76];
		expect(framingOf([LE_PORTEL, MARSEILLE], home)).toEqual({
			kind: 'bounds',
			bounds: [1.5809, 43.2965, 5.3698, 50.7128]
		});
		expect(framingOf([LE_PORTEL, { ...LE_PORTEL }], [8, 47])).toEqual({
			kind: 'bounds',
			bounds: [1.5809, 47, 8, 50.7128]
		});
	});
});

describe('pointsKey', () => {
	it('is the same for the same places, whatever the popups say', () => {
		const withPopup = { ...LE_PORTEL, popup: { text: '<a>x</a>' } };
		expect(pointsKey([withPopup, MARSEILLE])).toBe(pointsKey([LE_PORTEL, MARSEILLE]));
	});

	it('changes when a place is added or removed', () => {
		expect(pointsKey([LE_PORTEL])).not.toBe(pointsKey([LE_PORTEL, MARSEILLE]));
		expect(pointsKey([LE_PORTEL, MARSEILLE])).not.toBe(pointsKey([MARSEILLE]));
	});

	it('ignores the order', () => {
		expect(pointsKey([LE_PORTEL, MARSEILLE])).toBe(pointsKey([MARSEILLE, LE_PORTEL]));
	});
});
