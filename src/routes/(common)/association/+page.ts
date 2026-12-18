import { browserView } from '#lib/entries/loadEntries.ts';
import { associationView } from '#lib/entries/views.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async (event) => {
	const { data } = event;
	return {
		...data,
		memberEntries: await browserView(
			event,
			associationView(data.officers, data.boardMembers),
			data.memberEntries
		)
	};
};
