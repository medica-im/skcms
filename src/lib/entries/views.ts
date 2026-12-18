/**
 * What each page shows of the directory, computed from the whole list by the page's server load
 * (serverView) and again in the browser (browserView): the page carries this, never the list.
 */
import {
	allFacilities,
	allFacilityEntries,
	facilityEntries,
	findSecretariat
} from '#lib/components/Directory/sites.ts';
import { cardCatEntries, getAvatars } from '#lib/components/Directory/directory.ts';
import type { Entry } from '#lib/store/directoryStoreInterface.ts';
import type { Facility } from '#lib/interfaces/facility.interface.ts';
import type { Labels } from '#lib/interfaces/label.interace.ts';

/** /association: the entries of the officers and board members its cards show. */
export const associationView =
	(...groups: { effector_uid: string }[][]) =>
	(entries: Entry[]) => {
		const effectors = new Set(groups.flat().map((member) => member.effector_uid));
		return entries.filter((e) => effectors.has(e.effector_uid));
	};

/** /sites/[slug]: the entries at one facility, and its secretariat. */
export const siteView =
	(facilityUid: string | undefined, labels: Labels) => (entries: Entry[]) => ({
		entryMap: facilityEntries(entries, facilityUid, labels),
		secretariat: findSecretariat(entries, facilityUid)
	});

/**
 * An organization's home page: its occupations and the faces of its team, and its sites when
 * the page shows them.
 */
export const organizationHome =
	(orgUid: string, labels: Labels, facilities?: Facility[]) => (entries: Entry[]) => ({
		facilities: facilities ? allFacilities(facilities, entries, orgUid, true) : [],
		cardinalTypes: cardCatEntries(entries, labels, true, orgUid),
		teamCarousel: getAvatars(entries, orgUid)
	});

/** An organization's about page: its occupations and how many sites it has. */
export const organizationAbout =
	(orgUid: string, labels: Labels, facilities: Facility[]) => (entries: Entry[]) => ({
		cardinal: cardCatEntries(entries, labels, true, orgUid),
		siteCount: allFacilities(facilities, entries, orgUid, true).length
	});

/** A page that lists one or a few occupations: those entries, for its `entries`. */
export const ofEffectorTypes =
	(...slugs: string[]) =>
	(entries: Entry[]) =>
		entries.filter((e) => slugs.includes(e.effector_type.slug));

/** /sites: the organization's facilities and the entries at each. */
export const sitesView =
	(facilities: Facility[], orgUid: string, labels: Labels, currentOrg: boolean | null) =>
	(entries: Entry[]) => ({
		facilities: allFacilities(facilities, entries, orgUid, currentOrg, true),
		entryMap: allFacilityEntries(facilities, entries, orgUid, labels, currentOrg)
	});
