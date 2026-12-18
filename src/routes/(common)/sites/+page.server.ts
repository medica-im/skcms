import { ORIGIN } from '#lib/utils/origin.ts';
import { getOpenGraph } from '#lib/store/openGraphStore.ts';
import { serverView } from '#lib/entries/loadEntries.ts';
import { sitesView } from '#lib/entries/views.ts';
import { error } from '@sveltejs/kit';
import type { Facility } from '#lib/interfaces/facility.interface.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const { parent, fetch } = event;
	const { organization } = await parent();
	if (organization === undefined) throw new Error('organization undefined');
	const { labels } = await parent();
	if (labels === undefined) throw new Error('labels undefined');
	const { directory } = await parent();
	if (directory === undefined) throw new Error('directory undefined');
	const url = `${ORIGIN}/api/v2/public/facilities`;
	console.log('url', url);
	const response = await fetch(url, {
		method: 'GET',
		headers: {
			Accept: 'application/json',
			'content-type': 'application/json'
		}
	});
	if (!response.ok) {
		console.error(`/sites/ PageLoad fetch ${url} response status: ${response.status}`);
		error(response.status, {
			message: 'Une erreur est survenue.',
			code: response.status,
			type: 'site'
		});
	}
	const facilities: Facility[] = await response.json();
	const currentOrg = directory.setting.display_facility_organization;
	return {
		//websiteSchema: await websiteSchema.load(),
		...(await serverView(event, sitesView(facilities, organization.uid, labels, currentOrg))),
		organization: organization
	};
};
