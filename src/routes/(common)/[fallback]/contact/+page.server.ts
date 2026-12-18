import { mspPostgres } from '#lib/constants.ts';
import { establishments } from '#lib/components/Directory/sites.ts';
import { fetchFacilities } from '#lib/Facility/facility.ts';
import { serverView } from '#lib/entries/loadEntries.ts';
import type { PageServerLoad } from './$types';

/**
 * Only an MSP has a handful of establishments worth listing: a CPTS or a professional
 * organization has too many, and the list would help nobody.
 */
export const load: PageServerLoad = async (event) => {
	const { organization } = await event.parent();
	if (organization?.category.name !== mspPostgres) return { establishments: [] };
	const facilities = await fetchFacilities(event.fetch);
	return {
		establishments: await serverView(event, (entries) =>
			establishments(facilities, entries, organization.uid)
		)
	};
};
