import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { authReq } from '#lib/utils/request.ts';
import { variables } from '#lib/utils/constants.ts';
import type { InboxSummary, Message } from '#lib/Messaging/types.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, cookies, locals, fetch }) => {
	const session = await locals.auth();
	if (!session) {
		redirect(303, resolve(`signin?redirectTo=${url.pathname}`));
	}

	const get = async <T>(path: string): Promise<T | null> => {
		const response = await fetch(authReq(`${variables.BASE_URI}/api/v2${path}`, 'GET', cookies));
		if (!response.ok) {
			console.error(`GET ${path}`, response.status, response.statusText);
			return null;
		}
		return response.json();
	};

	const inboxes = (await get<InboxSummary[]>('/me/inboxes')) ?? [];
	const chosen = inboxes.find((i) => i.inbox.uid === url.searchParams.get('inbox')) ?? inboxes[0];
	const quarantined = url.searchParams.get('tab') === 'quarantine';
	const messages = chosen
		? ((await get<Message[]>(`/messages?inbox=${chosen.inbox.uid}&quarantined=${quarantined}`)) ?? [])
		: [];

	return { inboxes, chosen: chosen ?? null, messages, quarantined };
};
