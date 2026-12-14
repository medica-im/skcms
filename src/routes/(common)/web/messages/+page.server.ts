import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { authReq } from '#lib/utils/request.ts';
import { variables } from '#lib/utils/constants.ts';
import { parseFolder } from '#lib/Messaging/folders.ts';
import type { InboxSummary, Message, PersonalInbox } from '#lib/Messaging/types.ts';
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

	// First: it makes the member's own inbox when the site offers direct messages, so it is among those read below.
	const direct = await get<PersonalInbox>('/me/direct-inbox');
	const inboxes = (await get<InboxSummary[]>('/me/inboxes')) ?? [];
	// The folder read: everything, a kind of inbox (alone or its held-back messages), sent or settings.
	const { folder, unwanted } = parseFolder(url.searchParams);
	const sent = folder === 'sent';
	const settings = folder === 'settings';
	// The sent box is the user's own: it belongs to no inbox, and anyone signed in has one.
	const messages = settings
		? []
		: sent
			? ((await get<Message[]>('/me/sent')) ?? [])
			: ((await get<Message[]>(`/messages?quarantined=${unwanted}`)) ?? []);

	return { direct, inboxes, messages, folder, unwanted, sent, settings };
};
