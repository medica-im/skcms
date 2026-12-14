import { getRequestEvent, command } from '$app/server';
import * as z from 'zod';
import { authReq, type Method } from '#lib/utils/request.ts';
import { variables } from '#lib/utils/constants.ts';

const call = async (path: string, method: Method, body: unknown = null) => {
	const { cookies } = getRequestEvent();
	const request = authReq(
		`${variables.BASE_URI}/api/v2${path}`,
		method,
		cookies,
		body === null ? null : JSON.stringify(body)
	);
	const response = await fetch(request);
	if (!response.ok) console.error(`${method} ${path}`, response.status, response.statusText);
	return { success: response.ok, status: response.status };
};

const Uid = z.object({ uid: z.string().min(1) });

export const setMessageStatus = command(
	z.object({ uid: z.string().min(1), status: z.enum(['new', 'read', 'answered', 'archived']) }),
	({ uid, status }) => call(`/messages/${uid}`, 'PATCH', { status })
);

export const deleteMessage = command(Uid, ({ uid }) => call(`/messages/${uid}`, 'DELETE'));

export const replyToMessage = command(
	z.object({ uid: z.string().min(1), body: z.string().min(1) }),
	({ uid, body }) => call(`/messages/${uid}/reply`, 'POST', { body })
);

export const markSeen = command(Uid, ({ uid }) => call(`/messages/${uid}/seen`, 'POST'));

export const deleteSentMessage = command(Uid, ({ uid }) => call(`/me/sent/${uid}`, 'DELETE'));

export const reportSpam = command(Uid, ({ uid }) => call(`/messages/${uid}/spam`, 'POST'));

export const setReaderPrefs = command(
	z.object({ uid: z.string().min(1), notify: z.boolean().optional(), with_body: z.boolean().optional() }),
	({ uid, ...prefs }) => call(`/me/inboxes/${uid}`, 'PATCH', prefs)
);

export const saveEntryInbox = command(
	z.object({
		entry: z.string().min(1),
		enabled: z.boolean(),
		audience: z.enum(['public', 'staff', 'administrator'])
	}),
	({ entry, enabled, audience }) => call(`/entries/${entry}/inbox`, 'PATCH', { enabled, audience })
);

export const saveDirectInbox = command(z.object({ enabled: z.boolean() }), ({ enabled }) =>
	call('/me/direct-inbox', 'PATCH', { enabled })
);

export const saveMessagingSettings = command(
	z.object({
		entry_forms: z.boolean().optional(),
		user_inbox: z.boolean().optional(),
		retention_months: z.number().int().min(1).max(60).optional(),
		contact_enabled: z.boolean().optional(),
		contact_audience: z.enum(['public', 'staff', 'administrator']).optional(),
		contact_readers: z.array(z.string()).optional()
	}),
	(changes) => call('/site-settings', 'PATCH', changes)
);
