/**
 * OpenStreetMap draws a marker only from `?mlat=&mlon=`: the `#map=zoom/lat/lon` fragment alone
 * centres the map on the place and leaves nothing on it, so a visitor sent there saw a map and
 * no sign of the address.
 */
import { describe, it, expect } from 'vitest';
import { osmUrl } from './osmUrl.ts';

describe('osmUrl', () => {
	it('marks the place and centres the map on it', () => {
		expect(osmUrl({ latitude: '45.76', longitude: '4.85', zoom: 17 })).toBe(
			'https://www.openstreetmap.org/?mlat=45.76&mlon=4.85#map=17/45.76/4.85'
		);
	});

	it('zooms to street level when the address has no zoom of its own', () => {
		expect(osmUrl({ latitude: 45.76, longitude: 4.85 })).toContain('#map=19/');
	});
});
