import { describe, it, expect } from 'vitest';
import { directoryPathOn } from '../../tests/fixtures/session';

/**
 * Where a scenario finds the directory page.
 *
 * Two independent facts decide it: the base path the site is served under (a
 * deployment fact: unipa.fr proxies /annuaire to the app) and the directory's
 * own path inside the app (Setting.path, data: santelyon3 lists at /annuaire
 * behind a welcome page, annuaire.medica.im and unipa list on their home). A
 * step that hardcodes either one passes on the tenant it was written on and
 * 404s, or tests a welcome page, on the others.
 */
describe('directoryPathOn', () => {
	it('is /annuaire on a site at its root whose directory is behind a welcome page', () => {
		expect(directoryPathOn('', '/annuaire')).toBe('/annuaire');
	});

	it('is the home on a site at its root whose directory is the home page', () => {
		expect(directoryPathOn('', '/')).toBe('/');
	});

	it('is the prefixed home on a site served under a base path whose directory is the home page', () => {
		expect(directoryPathOn('/annuaire', '/')).toBe('/annuaire/');
	});

	it('takes an empty path for the home page, as the app does', () => {
		expect(directoryPathOn('', '')).toBe('/');
		expect(directoryPathOn('/annuaire', '')).toBe('/annuaire/');
	});

	it('puts the directory path under the base path when both are set', () => {
		expect(directoryPathOn('/annuaire', '/annuaire')).toBe('/annuaire/annuaire');
	});
});
