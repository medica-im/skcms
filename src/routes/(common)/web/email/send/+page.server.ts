import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { resolve } from '$app/paths';
import { entriesServerLoad } from '#lib/entries/loadEntries.ts';

export const ssr = false;

export const load: PageServerLoad = async ({ url, locals, parent, cookies, depends }) => {
	const session = await locals.auth();
	if (!session) {
		redirect(303, resolve(`signin?redirectTo=${url.pathname}`));
	}
	const { user } = await parent();
	if (!user || 'superuser' !== user.role) {
		error(403, 'Accès réservé aux administrateurs');
	}
	return entriesServerLoad({ cookies, depends });
};
