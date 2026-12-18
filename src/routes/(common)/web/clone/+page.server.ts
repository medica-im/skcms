import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { entriesServerLoad } from '#lib/entries/loadEntries.ts';
import type { PageServerLoad } from './$types';

/** Signed in, or nowhere. The backend is the real gate; this is the front door. */
export const load: PageServerLoad = async ({ locals, url, cookies, depends }) => {
	const session = await locals.auth();
	if (!session) redirect(303, resolve(`signin?redirectTo=${url.pathname}`));
	return { session, ...(await entriesServerLoad({ cookies, depends })) };
};
