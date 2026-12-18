/**
 * The distance from a searched address to each place. A page that does not load the directory
 * (an entry's own page) has no entries to measure: it shows no distance rather than failing.
 */
import { describe, it, expect } from 'vitest';
import { distanceEffectorsF } from './directoryStore.ts';
import type { AddressFeature } from './directoryStoreInterface.ts';

const LYON = { geometry: { coordinates: [4.8357, 45.764] } } as unknown as AddressFeature;

describe('distanceEffectorsF', () => {
	it('measures each place from the searched address', () => {
		const entries = [
			{ address: { longitude: '4.8357', latitude: '45.764', facility_uid: 'f1' } }
		] as never;
		expect(distanceEffectorsF(entries, LYON)).toEqual({ f1: 0 });
	});

	it('measures nothing on a page without the directory', () => {
		expect(distanceEffectorsF(undefined, LYON)).toEqual({});
	});
});
