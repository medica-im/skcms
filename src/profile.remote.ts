import { getRequestEvent, command } from '$app/server';
import * as z from 'zod';
import { authReq, type Method } from '#lib/utils/request.ts';
import { variables } from '#lib/utils/constants.ts';

const call = async (path: string, method: Method, body: unknown = null) => {
	const { cookies } = getRequestEvent();
	const response = await fetch(
		authReq(
			`${variables.BASE_URI}/api/v2${path}`,
			method,
			cookies,
			body === null ? null : JSON.stringify(body)
		)
	);
	if (!response.ok) console.error(`${method} ${path}`, response.status, response.statusText);
	return { success: response.ok, status: response.status };
};

/** The site name, the one a message is signed with: what the user typed, or their Google name. */
export const renameMe = command(z.object({ name: z.string() }), ({ name }) =>
	call('/users/me', 'PATCH', { name })
);

/** Offers the user's own picture to an entry they own. */
export const useMyPictureForEntry = command(z.object({ entry: z.string().min(1) }), ({ entry }) =>
	call(`/entries/${entry}/avatar/from-my-picture`, 'POST')
);
