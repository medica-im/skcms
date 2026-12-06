import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import type { LayoutServerLoad } from './$types';

// Superusers and administrators: administrators set the categories a directory
// offers and how its cards show a place; the owner switch and the minimum role
// stay superusers'. The backend refuses everyone else too (hard-coded role
// lists in api/routers/directories.py); this guard spares them a broken page.
// In the layout, so the list and each directory's page are guarded alike.
const ROLES = ['superuser', 'administrator'];

export const load: LayoutServerLoad = async ({ url, locals, parent }) => {
	const session = await locals.auth();
	if (!session) {
		redirect(303, resolve(`signin?redirectTo=${url.pathname}`));
	}

	const { user } = await parent();
	if (!ROLES.includes(user?.role ?? '')) {
		error(403, 'Access restricted to superusers and administrators');
	}

	return { session };
};
