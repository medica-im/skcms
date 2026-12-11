import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { authReq } from '#lib/utils/request.ts';
import { variables } from '#lib/utils/constants.ts';
import type { MessageMetadata, SiteSettingsOut } from '#lib/Messaging/types.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, cookies, locals, fetch }) => {
	const session = await locals.auth();
	if (!session) {
		redirect(303, resolve(`signin?redirectTo=${url.pathname}`));
	}

	const get = (path: string) =>
		fetch(authReq(`${variables.BASE_URI}/api/v2${path}`, 'GET', cookies));

	const settings = await get('/site-settings');
	// Hidden from anyone it is not for, rather than refused: a 403 says it exists.
	if (settings.status === 403) error(404);
	if (!settings.ok) error(502);
	const activity = await get('/site-messages');

	return {
		messaging: (await settings.json()) as SiteSettingsOut,
		activity: activity.ok ? ((await activity.json()) as MessageMetadata[]) : []
	};
};
