/**
 * A fetch of another site's resource that failed, as the page's own script reports it.
 *
 * MapLibre logs "AJAXError: Failed to fetch (0): <tile url>" when the tile server does not answer
 * (OpenStreetMap refuses, throttles, or the network moves under the browser). The message comes
 * from our bundle, so the check that ignores what other sites' scripts log does not see it, and a
 * map page failed a cold-load check for a server that is not ours. The failure of a request to
 * our own origin is still ours.
 */
import { describe, expect, it } from 'vitest';
import { isOtherSiteFetchFailure } from '../../tests/sites/otherSiteFetch';

const PAGE = 'https://staging.msp-vedene.fr/sites';

describe('isOtherSiteFetchFailure', () => {
	it('is true for a map tile the tile server did not give', () => {
		const text =
			'zr: AJAXError: Failed to fetch (0): https://tile.openstreetmap.org/19/269274/190694.png\n    at Hr (https://staging.msp-vedene.fr/_app/immutable/chunks/YZGb7X02.js:1:31884)';

		expect(isOtherSiteFetchFailure(text, PAGE)).toBe(true);
	});

	it('is false for a request to the page\'s own origin', () => {
		const text = 'AJAXError: Failed to fetch (0): https://staging.msp-vedene.fr/api/v2/entries';

		expect(isOtherSiteFetchFailure(text, PAGE)).toBe(false);
	});

	it('is false for a log that is not a failed fetch', () => {
		expect(isOtherSiteFetchFailure('TypeError: x is undefined', PAGE)).toBe(false);
		expect(isOtherSiteFetchFailure('Failed to load https://tile.openstreetmap.org/1.png', PAGE)).toBe(false);
	});

	it('is false when the failed fetch names no address', () => {
		expect(isOtherSiteFetchFailure('AJAXError: Failed to fetch (0)', PAGE)).toBe(false);
	});

	it('is false when the page address cannot be read', () => {
		expect(isOtherSiteFetchFailure('AJAXError: Failed to fetch (0): https://tile.openstreetmap.org/1.png', 'not a url')).toBe(false);
	});
});
