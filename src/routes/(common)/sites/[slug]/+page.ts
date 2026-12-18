import { fetchSchedules } from '#lib/Schedule/scheduleApi.ts';
import { browserView } from '#lib/entries/loadEntries.ts';
import { siteView } from '#lib/entries/views.ts';
import type { PageLoad } from './$types';

/**
 * The facility and `canEdit` come from the server load: the latter needs the
 * session cookie, which only the server can read.
 *
 * The entries at the facility and its secretariat are computed again here: in
 * the browser this refetches the directory and recomputes them, since the
 * server's copy comes back empty on staging.
 */
export const load: PageLoad = async (event) => {
	const { data, parent, fetch } = event;
	const { labels } = await parent();
	if (labels === undefined) throw new Error('labels undefined');
	const { entryMap, secretariat } = await browserView(event, siteView(data.facility?.uid, labels), {
		entryMap: data.entryMap,
		secretariat: data.secretariat
	});
	return {
		...data,
		entryMap,
		secretariat,
		secretariatSchedules: secretariat ? await fetchSchedules(fetch, secretariat.uid) : []
	};
};
