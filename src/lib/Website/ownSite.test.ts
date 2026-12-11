/**
 * The app bar offers a link to the organization's website. When the organization's
 * website IS the site being viewed (annuaire.cptsopalesud.fr served by the
 * organization whose website is annuaire.cptsopalesud.fr), the link goes in a
 * circle, so it is left out. "www." and the scheme do not make another site.
 */
import { describe, expect, it } from 'vitest';
import { isOwnSite } from './ownSite';

describe('a website that is the site being viewed', () => {
	it.each([
		['https://annuaire.cptsopalesud.fr', 'annuaire.cptsopalesud.fr'],
		['https://annuaire.cptsopalesud.fr/', 'annuaire.cptsopalesud.fr'],
		['http://annuaire.cptsopalesud.fr/accueil?x=1', 'annuaire.cptsopalesud.fr'],
		['https://ANNUAIRE.cptsopalesud.fr', 'annuaire.cptsopalesud.fr'],
		['https://www.santelyon3.fr', 'santelyon3.fr'],
		['https://santelyon3.fr', 'www.santelyon3.fr'],
		['https://santelyon3.fr:443/', 'santelyon3.fr']
	])('%s is %s', (url, host) => {
		expect(isOwnSite(url, host)).toBe(true);
	});
});

describe('a website that is another site', () => {
	it.each([
		['https://cptsopalesud.fr', 'annuaire.cptsopalesud.fr'],
		['https://annuaire.cptsopalesud.fr', 'cptsopalesud.fr'],
		['https://www.example.org', 'annuaire.example.org'],
		['https://santelyon3.fr.evil.example', 'santelyon3.fr']
	])('%s is not %s', (url, host) => {
		expect(isOwnSite(url, host)).toBe(false);
	});

	it('is not the site when the address cannot be read', () => {
		expect(isOwnSite('not a url', 'santelyon3.fr')).toBe(false);
		expect(isOwnSite('', 'santelyon3.fr')).toBe(false);
	});
});
