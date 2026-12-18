import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { resolve } from '$app/paths';
import { entriesServerLoad } from '#lib/entries/loadEntries.ts';

export const ssr = false;

export const load: PageServerLoad = async (event) => {
	const session = await event.locals.auth();
	if (!session) {
		redirect(303, resolve(`signin?redirectTo=${event.url.pathname}`));
	}
	return {
		session,
		...(await entriesServerLoad(event))
	};
};
