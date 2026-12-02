/**
 * What an entry page tells machines about the entry: schema.org JSON-LD built
 * from the values the public may see, and from nothing else.
 *
 * The payload an administrator's browser holds is larger than a crawler's
 * (staff-only phones, a private avatar), and the browser builds these tags
 * again after hydration. So the builder keeps only what is public itself:
 * every viewer, and every crawler, gets the same tags.
 *
 * A profession is a person; a service or an activity is an organization, of the
 * schema.org type its effector type names. A help line has no premises, so it
 * has no address, only the places it answers for.
 */
import { describe, it, expect } from 'vitest';
import { entryJsonLd, type EntryJsonLdContext } from './entryJsonLd';
import type { EntryFull } from '#lib/store/directoryStoreInterface.ts';
import type { ApiSchedule } from '#lib/Schedule/scheduleApi.ts';
import type { Phone } from '#lib/interfaces/phone.interface.ts';

const CANONICAL = 'https://unipa.fr/annuaire/e/salsac-laurent-ipa-37';

const context = (schedules: ApiSchedule[] = []): EntryJsonLdContext => ({
	origin: 'https://unipa.fr',
	base: '/annuaire',
	canonicalUrl: CANONICAL,
	schedules
});

// label is the short form a directory prints on a card; name is what a machine needs.
const ipaType = {
	uid: 't-ipa',
	name: 'infirmier en pratique avancée',
	label: 'IPA',
	raw_label: null,
	definition: null,
	slug: 'infirmier-en-pratique-avancee',
	synonyms: null,
	labels: ['EffectorType', 'HCW', 'RPPS'],
	nature: 'profession' as const,
	immaterial: false
};

const pharmacyType = {
	...ipaType,
	uid: 't-pharmacie',
	name: 'pharmacie',
	label: 'pharmacie',
	slug: 'pharmacie',
	labels: ['EffectorType'],
	nature: 'service' as const,
	schema_org: 'Pharmacy'
};

const helpLineType = {
	...pharmacyType,
	uid: 't-ligne',
	name: "ligne d'écoute",
	label: "ligne d'écoute",
	slug: 'ligne-ecoute',
	immaterial: true,
	schema_org: 'MedicalOrganization'
};

const entry = (overrides: Partial<EntryFull> = {}): EntryFull =>
	({
		uid: 'e1',
		slug: 'salsac-laurent-ipa-37',
		entrySlug: 'salsac-laurent-ipa-37',
		name: 'Laurent Salsac',
		label: 'Laurent Salsac',
		gender: 'M',
		active: true,
		access: 'anonymous',
		effector_type: ipaType,
		facility: { uid: 'f1', name: 'Cabinet Victor Hugo', slug: 'cabinet-victor-hugo', siret: null },
		address: {
			street: '6bis Avenue Victor Hugo',
			building: null,
			geographical_complement: null,
			zip: '37300',
			city: 'Joué-lès-Tours',
			country: 'France',
			latitude: '47.3517',
			longitude: '0.6606',
			department: { code: '37', name: 'Indre-et-Loire' },
			region: { code: '24', name: 'Centre-Val de Loire' }
		},
		phones: [],
		emails: [],
		websites: [],
		socialnetworks: [],
		appointments: [],
		avatar: null,
		spoken_languages: [],
		rpps: null,
		owner: ['neo4j-user-owner'],
		creator: ['neo4j-user-creator'],
		redeemEmail: 'redeem@example.org',
		directories: ['unipa'],
		...overrides
	}) as unknown as EntryFull;

const phone = (id: number, number: string, roles: string[], type: Phone['type'] = 'W') => ({
	id,
	phone: number,
	type,
	roles
});

describe('entryJsonLd, for a profession', () => {
	it('is a Person, named, with its occupation and its page', () => {
		expect(entryJsonLd(entry(), context())).toMatchObject({
			'@context': 'https://schema.org',
			'@type': 'Person',
			'@id': `${CANONICAL}#entry`,
			url: CANONICAL,
			mainEntityOfPage: CANONICAL,
			name: 'Laurent Salsac',
			jobTitle: 'infirmier en pratique avancée',
			hasOccupation: { '@type': 'Occupation', name: 'infirmier en pratique avancée' },
			gender: 'https://schema.org/Male'
		});
	});

	it('leaves the gender out when the entry has none', () => {
		expect(entryJsonLd(entry({ gender: null }), context())).not.toHaveProperty('gender');
	});

	it('works at the facility, with its page, its postal address and its position', () => {
		expect(entryJsonLd(entry(), context())).toMatchObject({
			workLocation: {
				'@type': 'Place',
				name: 'Cabinet Victor Hugo',
				url: 'https://unipa.fr/annuaire/sites/cabinet-victor-hugo',
				address: {
					'@type': 'PostalAddress',
					streetAddress: '6bis Avenue Victor Hugo',
					postalCode: '37300',
					addressLocality: 'Joué-lès-Tours',
					addressRegion: 'Indre-et-Loire',
					addressCountry: 'France'
				},
				geo: { '@type': 'GeoCoordinates', latitude: 47.3517, longitude: 0.6606 }
			}
		});
	});

	it('places the facility in its département, and the département in its région', () => {
		expect(entryJsonLd(entry(), context())).toMatchObject({
			workLocation: {
				containedInPlace: {
					'@type': 'AdministrativeArea',
					name: 'Indre-et-Loire',
					containedInPlace: { '@type': 'AdministrativeArea', name: 'Centre-Val de Loire' }
				}
			}
		});
	});

	it('leaves the place unnamed when its facility has no name', () => {
		const ld = entryJsonLd(
			entry({ facility: { uid: 'f1', name: '', label: '', slug: '1-rue-du-pont', siret: null } as never }),
			context()
		);
		expect(ld).not.toHaveProperty('workLocation.name');
	});

	it('gives no position when the facility has no coordinates', () => {
		const ld = entryJsonLd(
			entry({ address: { ...entry().address, latitude: null, longitude: null } }),
			context()
		);
		expect(ld).not.toHaveProperty('workLocation.geo');
	});

	it('names the RPPS number as an identifier', () => {
		expect(entryJsonLd(entry({ rpps: 10105451453 }), context())).toMatchObject({
			identifier: { '@type': 'PropertyValue', propertyID: 'RPPS', value: '10105451453' }
		});
	});

	it('lists the languages spoken', () => {
		const ld = entryJsonLd(
			entry({ spoken_languages: [{ tag: 'fr', name: 'français' }, { tag: 'en', name: 'anglais' }] }),
			context()
		);
		expect(ld).toMatchObject({ knowsLanguage: ['fr', 'en'] });
	});

	it('offers each appointment page as a reservation', () => {
		const ld = entryJsonLd(
			entry({
				appointments: [
					{ uid: 'a1', entry: 'e1', url: 'https://rdv.example.org/salsac', phone: null, location: null }
				]
			}),
			context()
		);
		expect(ld).toMatchObject({
			potentialAction: [
				{
					'@type': 'ReserveAction',
					target: { '@type': 'EntryPoint', urlTemplate: 'https://rdv.example.org/salsac' }
				}
			]
		});
	});
});

describe('entryJsonLd, what the public may see', () => {
	it('keeps the phones, emails, websites and networks open to anonymous, and only those', () => {
		const ld = entryJsonLd(
			entry({
				phones: [phone(1, '+33247000000', ['anonymous', 'staff']), phone(2, '+33699999999', ['staff'])],
				emails: [
					{ id: 1, email: 'public@example.org', roles: ['anonymous'] },
					{ id: 2, email: 'private@example.org', roles: ['staff'] }
				],
				websites: [
					{ id: 1, url: 'https://salsac.example.org', roles: ['anonymous'] },
					{ id: 2, url: 'https://intranet.example.org', roles: ['administrator'] }
				],
				socialnetworks: [
					{ id: 1, handle: 'salsac', url: 'https://linkedin.com/in/salsac', type: 'LI', type_display: 'LinkedIn', roles: ['anonymous'] },
					{ id: 2, handle: 'priv', url: 'https://x.com/priv', type: 'TW', type_display: 'X', roles: ['staff'] }
				]
			}),
			context()
		);
		expect(ld).toMatchObject({
			telephone: '+33247000000',
			email: 'public@example.org',
			sameAs: ['https://salsac.example.org', 'https://linkedin.com/in/salsac']
		});
		const text = JSON.stringify(ld);
		for (const hidden of ['+33699999999', 'private@example.org', 'intranet.example.org', 'x.com/priv']) {
			expect(text).not.toContain(hidden);
		}
	});

	it('is a list when there are several, a plain value when there is one', () => {
		const ld = entryJsonLd(
			entry({ phones: [phone(1, '+33247000000', ['anonymous']), phone(2, '+33247000001', ['anonymous'])] }),
			context()
		);
		expect(ld).toMatchObject({ telephone: ['+33247000000', '+33247000001'] });
	});

	it('puts a fax number apart from the telephones', () => {
		const ld = entryJsonLd(
			entry({ phones: [phone(1, '+33247000000', ['anonymous']), phone(2, '+33247000002', ['anonymous'], 'F')] }),
			context()
		);
		expect(ld).toMatchObject({ telephone: '+33247000000', faxNumber: '+33247000002' });
	});

	it('shows the picture under the site, only when it is open to anonymous', () => {
		const open = entryJsonLd(
			entry({ avatar: { sm: '/media/a-sm.jpg', lg: '/media/a-lg.jpg', raw: '/media/a.jpg', access: 'anonymous' } }),
			context()
		);
		expect(open).toMatchObject({ image: 'https://unipa.fr/annuaire/media/a-lg.jpg' });

		const restricted = entryJsonLd(
			entry({ avatar: { sm: '/media/a-sm.jpg', lg: '/media/a-lg.jpg', raw: '/media/a.jpg', access: 'staff' } }),
			context()
		);
		expect(restricted).not.toHaveProperty('image');
	});

	it('never carries who owns or created the entry, the redeem email or the access level', () => {
		const text = JSON.stringify(entryJsonLd(entry(), context()));
		for (const private_ of ['neo4j-user-owner', 'neo4j-user-creator', 'redeem@example.org']) {
			expect(text).not.toContain(private_);
		}
		expect(text).not.toContain('"access"');
		expect(text).not.toContain('"directories"');
	});
});

describe('entryJsonLd, hours', () => {
	const onSite: ApiSchedule = {
		uid: 's1',
		entry: 'e1',
		channel: 'on_site',
		label: null,
		holidays: 'closed',
		days: {
			'1': [{ opens: '09:00', closes: '12:00' }, { opens: '14:00', closes: '18:00' }],
			'2': [{ opens: '09:00', closes: '12:00' }, { opens: '14:00', closes: '18:00' }],
			'6': [{ opens: '08:00', closes: '24:00' }]
		}
	};

	it('groups the days sharing a period, on the place', () => {
		const ld = entryJsonLd(entry(), context([onSite])) as any;
		expect(ld.workLocation.openingHoursSpecification).toContainEqual({
			'@type': 'OpeningHoursSpecification',
			dayOfWeek: ['https://schema.org/Monday', 'https://schema.org/Tuesday'],
			opens: '09:00',
			closes: '12:00'
		});
	});

	it('writes the end of the day as 23:59', () => {
		const ld = entryJsonLd(entry(), context([onSite])) as any;
		expect(ld.workLocation.openingHoursSpecification).toContainEqual({
			'@type': 'OpeningHoursSpecification',
			dayOfWeek: ['https://schema.org/Saturday'],
			opens: '08:00',
			closes: '23:59'
		});
	});

	it('gives the hours of answering by phone as a contact point, not as the place being open', () => {
		const byPhone: ApiSchedule = {
			uid: 's2',
			entry: 'e1',
			channel: 'phone',
			label: 'Secrétariat',
			holidays: 'closed',
			days: { '3': [{ opens: '10:00', closes: '12:00' }] }
		};
		const ld = entryJsonLd(
			entry({ phones: [phone(1, '+33247000000', ['anonymous'])] }),
			context([byPhone])
		) as any;
		expect(ld.contactPoint).toEqual([
			{
				'@type': 'ContactPoint',
				contactType: 'phone',
				name: 'Secrétariat',
				telephone: '+33247000000',
				hoursAvailable: [
					{
						'@type': 'OpeningHoursSpecification',
						dayOfWeek: ['https://schema.org/Wednesday'],
						opens: '10:00',
						closes: '12:00'
					}
				]
			}
		]);
		expect(ld.workLocation).not.toHaveProperty('openingHoursSpecification');
	});
});

describe('entryJsonLd, for a service or an activity', () => {
	const pharmacy = (overrides: Partial<EntryFull> = {}) =>
		entry({ name: 'Pharmacie du Centre', effector_type: pharmacyType, gender: null, ...overrides });

	it('is of the schema.org type its effector type names', () => {
		expect(entryJsonLd(pharmacy(), context())).toMatchObject({
			'@type': 'Pharmacy',
			name: 'Pharmacie du Centre',
			address: { '@type': 'PostalAddress', addressRegion: 'Indre-et-Loire' },
			location: { '@type': 'Place', geo: { latitude: 47.3517, longitude: 0.6606 } }
		});
	});

	it('carries its position and its hours itself, as a business does', () => {
		const onSite: ApiSchedule = {
			uid: 's1',
			entry: 'e1',
			channel: 'on_site',
			label: null,
			holidays: 'closed',
			days: { '1': [{ opens: '09:00', closes: '19:00' }] }
		};
		expect(entryJsonLd(pharmacy(), context([onSite]))).toMatchObject({
			geo: { '@type': 'GeoCoordinates', latitude: 47.3517, longitude: 0.6606 },
			openingHoursSpecification: [
				{ dayOfWeek: ['https://schema.org/Monday'], opens: '09:00', closes: '19:00' }
			]
		});
	});

	it('is a plain Organization when its type names none', () => {
		const noType = { ...pharmacyType, schema_org: null };
		expect(entryJsonLd(pharmacy({ effector_type: noType }), context())).toMatchObject({
			'@type': 'Organization'
		});
	});

	it('has no gender and no occupation', () => {
		const ld = entryJsonLd(pharmacy({ gender: 'M' }), context());
		expect(ld).not.toHaveProperty('gender');
		expect(ld).not.toHaveProperty('jobTitle');
		expect(ld).not.toHaveProperty('hasOccupation');
	});

	it('lists the payments accepted, as a business does', () => {
		const ld = entryJsonLd(
			pharmacy({
				payment_methods: [
					{ uid: 'p1', name: 'cb', label_fr: 'Carte bancaire', label_en: 'Credit card', definition_fr: null, definition_en: null }
				]
			}),
			context()
		);
		expect(ld).toMatchObject({ paymentAccepted: 'Carte bancaire' });
	});

	it('does not claim payments for an organization that is not a business', () => {
		const ngo = { ...pharmacyType, schema_org: 'NGO' };
		const ld = entryJsonLd(
			pharmacy({
				effector_type: ngo,
				payment_methods: [
					{ uid: 'p1', name: 'cb', label_fr: 'Carte bancaire', label_en: 'Credit card', definition_fr: null, definition_en: null }
				]
			}),
			context()
		);
		expect(ld).not.toHaveProperty('paymentAccepted');
	});

	it('points to the organization that runs it and to those it runs', () => {
		const ld = entryJsonLd(
			pharmacy({
				run_by: { uid: 'r1', slug: 'cpts-tours', name: 'CPTS Tours', label: null, effector_type: 'CPTS', siren: '123456789' },
				services: [{ uid: 's1', slug: 'garde-centre', name: 'Garde du Centre', label: null, effector_type: 'service' }]
			}),
			context()
		);
		expect(ld).toMatchObject({
			parentOrganization: { '@id': 'https://unipa.fr/annuaire/e/cpts-tours#entry', name: 'CPTS Tours' },
			subOrganization: [{ '@id': 'https://unipa.fr/annuaire/e/garde-centre#entry', name: 'Garde du Centre' }]
		});
	});

	it('names its SIREN and the facility SIRET as identifiers', () => {
		const ld = entryJsonLd(
			pharmacy({
				siren: '123456789',
				facility: { uid: 'f1', name: 'Pharmacie', slug: 'pharmacie', siret: '12345678900012' } as never
			}),
			context()
		);
		expect(ld).toMatchObject({
			identifier: [
				{ '@type': 'PropertyValue', propertyID: 'SIREN', value: '123456789' },
				{ '@type': 'PropertyValue', propertyID: 'SIRET', value: '12345678900012' }
			]
		});
	});

	it('is an organization when its type says nothing of its nature but is not a health worker', () => {
		const unknown = { ...pharmacyType, nature: null, schema_org: null };
		expect(entryJsonLd(pharmacy({ effector_type: unknown }), context())).toMatchObject({
			'@type': 'Organization'
		});
	});

	it('is a person when its type says nothing of its nature but is a health worker', () => {
		const unknown = { ...ipaType, nature: null };
		expect(entryJsonLd(entry({ effector_type: unknown }), context())).toMatchObject({ '@type': 'Person' });
	});
});

describe('entryJsonLd, for a help line with no premises', () => {
	const helpLine = (overrides: Partial<EntryFull> = {}) =>
		entry({
			name: 'Fil Santé Jeunes',
			effector_type: helpLineType,
			gender: null,
			coverage: [
				{ uid: 'c1', name: 'France', kind: 'country', code: 'FR' },
				{ uid: 'c2', name: 'Indre-et-Loire', kind: 'department', code: '37' }
			],
			...overrides
		});

	it('has no address, no position and no place', () => {
		const ld = entryJsonLd(helpLine(), context());
		expect(ld).not.toHaveProperty('address');
		expect(ld).not.toHaveProperty('location');
		expect(JSON.stringify(ld)).not.toContain('Joué-lès-Tours');
	});

	it('answers for the places it covers', () => {
		expect(entryJsonLd(helpLine(), context())).toMatchObject({
			areaServed: [
				{ '@type': 'Country', name: 'France' },
				{ '@type': 'AdministrativeArea', name: 'Indre-et-Loire' }
			]
		});
	});
});

describe('entryJsonLd, free of charge', () => {
	const service = (overrides: Partial<EntryFull> = {}) =>
		entry({ name: 'Maison des Adolescents', effector_type: pharmacyType, gender: null, ...overrides });

	it('says a person who is free is free where they work', () => {
		expect(entryJsonLd(entry({ free: true }), context())).toMatchObject({
			workLocation: { '@type': 'Place', isAccessibleForFree: true }
		});
	});

	it('says a service that is free is free where it is', () => {
		expect(entryJsonLd(service({ free: true }), context())).toMatchObject({
			location: { '@type': 'Place', isAccessibleForFree: true }
		});
	});

	it('says nothing for an entry that is not free or does not say', () => {
		for (const free of [false, null, undefined]) {
			expect(JSON.stringify(entryJsonLd(service({ free }), context()))).not.toContain('isAccessibleForFree');
			expect(JSON.stringify(entryJsonLd(entry({ free }), context()))).not.toContain('isAccessibleForFree');
		}
	});

	it('says nothing for a help line, which has no place to be free at', () => {
		const helpLine = entry({ name: 'Fil Santé Jeunes', effector_type: helpLineType, gender: null, free: true });
		expect(JSON.stringify(entryJsonLd(helpLine, context()))).not.toContain('isAccessibleForFree');
	});
});
