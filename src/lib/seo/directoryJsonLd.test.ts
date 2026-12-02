/**
 * What a directory's home page tells machines about itself: that it is the
 * directory of an organization, and which.
 *
 * It does not list the entries. Each is already a link in the page, a line of
 * the sitemap and a page with its own JSON-LD; repeating them here would make
 * every visitor download them a fourth time, for a rich result no search
 * engine gives a directory of people.
 */
import { describe, it, expect } from 'vitest';
import { directoryJsonLd } from './directoryJsonLd';
import type { Organization } from '#lib/interfaces/organization.ts';

const unipa = {
	name: 'Union Nationale des Infirmier·es en Pratique Avancée',
	formatted_name: 'Union Nationale des Infirmiers en Pratique Avancée',
	formatted_name_short: 'UNIPA',
	website_title: 'Annuaire UNIPA',
	website_description: "Annuaire de l'Union Nationale des Infirmier·es en Pratique Avancée.",
	language: 'fr',
	logo: '/media/organization/logo/unipa.png',
	contact: {
		websites: [{ id: 1, url: 'https://unipa.fr', roles: ['anonymous'] }],
		socialnetworks: [
			{ id: 1, handle: 'unipa', url: 'https://linkedin.com/company/unipa', type: 'LI', type_display: 'LinkedIn', roles: ['anonymous'] },
			{ id: 2, handle: 'x', url: 'https://x.com/private', type: 'TW', type_display: 'X', roles: ['staff'] }
		]
	}
} as unknown as Organization;

const site = { origin: 'https://unipa.fr', base: '/annuaire' };
const HOME = 'https://unipa.fr/annuaire/';

const graph = (organization: Organization = unipa) =>
	(directoryJsonLd({ ...site, url: HOME, organization }) as any)['@graph'] as Record<string, any>[];

describe('directoryJsonLd', () => {
	it('is a page of the directory, named and described, published by the organization', () => {
		expect(graph()[0]).toMatchObject({
			'@type': 'CollectionPage',
			'@id': `${HOME}#webpage`,
			url: HOME,
			name: 'Annuaire UNIPA',
			description: "Annuaire de l'Union Nationale des Infirmier·es en Pratique Avancée.",
			inLanguage: 'fr',
			publisher: { '@id': `${HOME}#organization` }
		});
	});

	it('is the organization, with its short name, its site and its logo under the site', () => {
		expect(graph()[1]).toMatchObject({
			'@type': 'Organization',
			'@id': `${HOME}#organization`,
			name: 'Union Nationale des Infirmiers en Pratique Avancée',
			alternateName: 'UNIPA',
			url: 'https://unipa.fr',
			logo: 'https://unipa.fr/annuaire/media/organization/logo/unipa.png'
		});
	});

	it('points to the organization elsewhere on the web, only where anonymous may see it', () => {
		expect(graph()[1].sameAs).toEqual(['https://unipa.fr', 'https://linkedin.com/company/unipa']);
	});

	it('lists no entry', () => {
		expect(graph()).toHaveLength(2);
		expect(JSON.stringify(graph())).not.toMatch(/ItemList|Person/);
	});

	it('leaves out what the organization does not have', () => {
		const bare = {
			...unipa,
			formatted_name_short: undefined,
			logo: null,
			contact: { websites: [], socialnetworks: [] }
		} as unknown as Organization;
		const [, organization] = graph(bare);
		expect(organization).not.toHaveProperty('alternateName');
		expect(organization).not.toHaveProperty('logo');
		expect(organization).not.toHaveProperty('sameAs');
	});

	it('does not repeat the name as its short name', () => {
		const same = { ...unipa, formatted_name_short: unipa.formatted_name } as Organization;
		expect(graph(same)[1]).not.toHaveProperty('alternateName');
	});
});
