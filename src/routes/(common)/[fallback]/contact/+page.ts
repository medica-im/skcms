//import { websiteSchema } from '#lib/store/facilityStore.ts';
import { getOpenGraph } from '#lib/store/openGraphStore.ts';
import { ORIGIN } from '#lib/utils/origin.ts';
import { mspPostgres } from '#lib/constants.ts';
import { establishments } from '#lib/components/Directory/sites.ts';
import { fetchFacilities } from '#lib/Facility/facility.ts';
import type { EntryFull } from '#lib/store/directoryStoreInterface.ts';
import { loadContactInbox } from '#lib/Messaging/contactInbox.ts';
import { browserView } from '#lib/entries/loadEntries.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async (event) => {
	const { fetch, parent, data } = event;
	const { organization } = await parent();
	if (organization === undefined) throw new Error('organization undefined');
	let entry: EntryFull | undefined;
	const response = await fetch(`${ORIGIN}/api/v2/fullentries/${organization.uid}`);
	if (response.ok) {
		entry = await response.json();
	}
	const places =
		organization.category.name === mspPostgres
			? await browserView(
					event,
					async (entries) =>
						establishments(await fetchFacilities(fetch), entries, organization.uid),
					data.establishments
				)
			: [];
	const contactInbox = await loadContactInbox(fetch);
	return {
		fullentry: entry,
		establishments: places,
		contactInbox
	};
};
