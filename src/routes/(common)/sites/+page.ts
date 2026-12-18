import { browserView } from '#lib/entries/loadEntries.ts';
import { sitesView } from '#lib/entries/views.ts';
import { fetchFacilities } from '#lib/Facility/facility.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async (event) => {
	const { data, parent, fetch } = event;
	const { organization, labels, directory } = await parent();
	if (organization === undefined) throw new Error('organization undefined');
	if (labels === undefined) throw new Error('labels undefined');
	if (directory === undefined) throw new Error('directory undefined');
	const currentOrg = directory.setting.display_facility_organization;
	const view = await browserView(
		event,
		async (entries) =>
			sitesView(await fetchFacilities(fetch), organization.uid, labels, currentOrg)(entries),
		{ facilities: data.facilities, entryMap: data.entryMap }
	);
	return { ...data, ...view };
};
