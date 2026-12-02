/**
 * A directory home's schema.org JSON-LD. See directoryJsonLd.test.ts for why it
 * names the page and the organization and lists no entry.
 *
 * A CollectionPage, not a WebSite: on a site whose directory is one section
 * among others (/annuaire next to a WordPress site), the WebSite is the whole
 * site, which this page does not describe.
 */
import type { Organization } from '#lib/interfaces/organization.ts';
import { compact, pageUrl, publicItems, type Json, type Site } from './schemaParts.ts';

export interface DirectoryJsonLdSource extends Site {
	/** The page's public address. */
	url: string;
	organization: Organization;
}

export function directoryJsonLd({
	origin,
	base,
	url,
	organization
}: DirectoryJsonLdSource): Json {
	const { formatted_name: name, formatted_name_short: shortName, logo, contact } = organization;
	const sameAs = [
		...publicItems(contact?.websites).map((w) => w.url),
		...publicItems(contact?.socialnetworks).map((s) => s.url)
	];
	return {
		'@context': 'https://schema.org',
		'@graph': [
			compact({
				'@type': 'CollectionPage',
				'@id': `${url}#webpage`,
				url,
				name: organization.website_title,
				description: organization.website_description,
				inLanguage: organization.language,
				publisher: { '@id': `${url}#organization` }
			}),
			compact({
				'@type': 'Organization',
				'@id': `${url}#organization`,
				name,
				alternateName: shortName && shortName !== name ? shortName : undefined,
				url: origin,
				logo: logo ? pageUrl({ origin, base }, logo) : undefined,
				sameAs
			})
		]
	};
}
