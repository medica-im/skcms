/**
 * An entry page's schema.org JSON-LD. See entryJsonLd.test.ts for the rules:
 * public values only, a profession is a Person, a service an Organization of
 * the type its effector type names, a help line has no premises.
 */
import type { Thing, WithContext } from 'schema-dts';
import type { Address } from '#lib/interfaces/facility.interface.ts';
import type { Period } from '#lib/Schedule/openingHours.ts';
import type { ApiSchedule } from '#lib/Schedule/scheduleApi.ts';
import type { Coverage, EntryFull } from '#lib/store/directoryStoreInterface.ts';
import { entryCanonicalUrl } from './entryMeta.ts';
import { compact, oneOrMany, pageUrl, publicItems, type Json, type Site } from './schemaParts.ts';

export interface EntryJsonLdContext extends Site {
	canonicalUrl: string;
	schedules: ApiSchedule[];
}

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const ISO_DAYS = [1, 2, 3, 4, 5, 6, 7];
const GENDERS: Record<string, string> = { F: 'Female', M: 'Male' };

/** The organization types that are businesses to schema.org: they carry a position, hours and payments. */
const BUSINESS_TYPES = new Set([
	'Pharmacy',
	'MedicalClinic',
	'Hospital',
	'Dentist',
	'Optician',
	'MedicalBusiness',
	'LocalBusiness'
]);

const AREA_TYPES: Record<Coverage['kind'], string> = {
	country: 'Country',
	region: 'AdministrativeArea',
	department: 'AdministrativeArea',
	commune: 'City'
};

const facilityAddress = ({ origin, base }: Site, slug: string) => `${origin}${base}/sites/${slug}`;

const isPerson = ({ effector_type: { nature, labels } }: EntryFull) =>
	nature ? nature === 'profession' : !!labels?.includes('HCW');

const hoursSpecifications = (schedules: ApiSchedule[]): Json[] => {
	const byPeriod = new Map<string, { period: Period; days: string[] }>();
	for (const schedule of schedules) {
		for (const day of ISO_DAYS) {
			for (const period of schedule.days[String(day)] ?? []) {
				const key = `${period.opens}-${period.closes}`;
				const group = byPeriod.get(key) ?? { period, days: [] };
				group.days.push(`https://schema.org/${WEEK[day - 1]}`);
				byPeriod.set(key, group);
			}
		}
	}
	return [...byPeriod.values()].map(({ period, days }) => ({
		'@type': 'OpeningHoursSpecification',
		dayOfWeek: days,
		opens: period.opens,
		closes: period.closes === '24:00' ? '23:59' : period.closes
	}));
};

const postalAddress = (a: Address): Json =>
	compact({
		'@type': 'PostalAddress',
		streetAddress: [a.street, a.building, a.geographical_complement].filter(Boolean).join(', '),
		postalCode: a.zip,
		addressLocality: a.city,
		addressRegion: a.department?.name,
		addressCountry: a.country || 'FR'
	});

const geoCoordinates = ({ latitude, longitude }: Address): Json | undefined => {
	const lat = latitude === null ? NaN : Number(latitude);
	const lon = longitude === null ? NaN : Number(longitude);
	return Number.isFinite(lat) && Number.isFinite(lon)
		? { '@type': 'GeoCoordinates', latitude: lat, longitude: lon }
		: undefined;
};

const containedIn = ({ department, region }: Address): Json | undefined =>
	department
		? compact({
				'@type': 'AdministrativeArea',
				name: department.name,
				containedInPlace: region ? { '@type': 'AdministrativeArea', name: region.name } : undefined
			})
		: undefined;

const place = (entry: EntryFull, context: EntryJsonLdContext, onSite: ApiSchedule[]): Json => {
	const { facility, address } = entry;
	return compact({
		'@type': 'Place',
		name: facility?.name,
		url: facility?.slug ? facilityAddress(context, facility.slug) : undefined,
		address: postalAddress(address),
		geo: geoCoordinates(address),
		containedInPlace: containedIn(address),
		openingHoursSpecification: hoursSpecifications(onSite),
		isAccessibleForFree: entry.free === true ? true : undefined
	});
};

const areaServed = (coverage: Coverage[] | undefined): Json[] =>
	(coverage ?? [])
		.filter((c) => c.name)
		.map((c) => ({ '@type': AREA_TYPES[c.kind], name: c.name }));

/** The picture's address under the site, and only when anonymous may see it. */
export const entryImageUrl = (entry: EntryFull, site: Site): string | undefined => {
	const { avatar } = entry;
	if (!avatar || (avatar.access ?? 'anonymous') !== 'anonymous') return undefined;
	const path = avatar.lg || avatar.raw || avatar.sm;
	if (!path) return undefined;
	return /^https?:/.test(path) ? path : pageUrl(site, path);
};

const contacts = (entry: EntryFull): Json => {
	const phones = publicItems(entry.phones);
	const sameAs = [
		...publicItems(entry.websites).map((w) => w.url),
		...publicItems(entry.socialnetworks).map((s) => s.url)
	];
	return compact({
		telephone: oneOrMany(phones.filter((p) => p.type !== 'F' && p.type !== 'AS').map((p) => p.phone)),
		faxNumber: oneOrMany(phones.filter((p) => p.type === 'F').map((p) => p.phone)),
		email: oneOrMany(publicItems(entry.emails).map((e) => e.email)),
		sameAs
	});
};

const contactPoints = (entry: EntryFull, remote: ApiSchedule[]): Json[] => {
	const telephone = publicItems(entry.phones).find((p) => p.type !== 'F' && p.type !== 'AS')?.phone;
	return remote.map((schedule) =>
		compact({
			'@type': 'ContactPoint',
			contactType: schedule.channel,
			name: schedule.label,
			telephone: schedule.channel === 'phone' || schedule.channel === 'sms' ? telephone : undefined,
			hoursAvailable: hoursSpecifications([schedule])
		})
	);
};

const reservations = (entry: EntryFull): Json[] =>
	(entry.appointments ?? [])
		.filter((a) => a.url)
		.map((a) => ({
			'@type': 'ReserveAction',
			target: { '@type': 'EntryPoint', urlTemplate: a.url }
		}));

const identifier = (propertyID: string, value: string | number | null | undefined): Json | undefined =>
	value ? { '@type': 'PropertyValue', propertyID, value: String(value) } : undefined;

const relatedOrganizations = (
	related: { slug: string; name: string }[] | null | undefined,
	context: EntryJsonLdContext
): Json[] =>
	(related ?? []).map(({ slug, name }) => ({
		'@id': `${entryCanonicalUrl(context.origin, context.base, slug)}#entry`,
		name
	}));

export function entryJsonLd(entry: EntryFull, context: EntryJsonLdContext): WithContext<Thing> {
	const { effector_type: type } = entry;
	const person = isPerson(entry);
	const premises = !type.immaterial;
	const onSite = context.schedules.filter((s) => s.channel === 'on_site');
	const remote = context.schedules.filter((s) => s.channel !== 'on_site');
	const schemaType = person ? 'Person' : type.schema_org || 'Organization';
	const business = BUSINESS_TYPES.has(schemaType);

	const common = {
		'@context': 'https://schema.org',
		'@type': schemaType,
		'@id': `${context.canonicalUrl}#entry`,
		url: context.canonicalUrl,
		mainEntityOfPage: context.canonicalUrl,
		name: entry.name,
		description: entry.description,
		image: entryImageUrl(entry, context),
		...contacts(entry),
		knowsLanguage: (entry.spoken_languages ?? []).map((l) => l.tag),
		areaServed: areaServed(entry.coverage),
		contactPoint: contactPoints(entry, remote),
		potentialAction: reservations(entry)
	};

	if (person) {
		const occupation = type.name;
		return compact({
			...common,
			gender: entry.gender ? `https://schema.org/${GENDERS[entry.gender] ?? 'Other'}` : undefined,
			jobTitle: occupation,
			hasOccupation: { '@type': 'Occupation', name: occupation },
			identifier: identifier('RPPS', entry.rpps),
			workLocation: premises ? place(entry, context, onSite) : undefined
		}) as WithContext<Thing>;
	}

	const payments = (entry.payment_methods ?? []).map((p) => p.label_fr).join(', ');
	const location = premises ? place(entry, context, onSite) : undefined;
	return compact({
		...common,
		identifier: oneOrMany(
			[identifier('SIREN', entry.siren), identifier('SIRET', entry.facility?.siret)].filter(
				(i): i is Json => !!i
			)
		),
		address: premises ? postalAddress(entry.address) : undefined,
		location,
		geo: business && premises ? geoCoordinates(entry.address) : undefined,
		openingHoursSpecification: business && premises ? hoursSpecifications(onSite) : undefined,
		paymentAccepted: business ? payments : undefined,
		parentOrganization: entry.run_by ? relatedOrganizations([entry.run_by], context)[0] : undefined,
		subOrganization: relatedOrganizations(entry.services, context)
	}) as WithContext<Thing>;
}
