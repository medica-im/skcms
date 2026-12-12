import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { variables } from '#lib/utils/constants.ts';
import { authCookieHeader } from '#lib/utils/request.ts';

/** The signed-in user's own picture, for internal screens: not an entry's avatar. */
const failure = async (response: Response, fallback: string): Promise<never> => {
	const data = await response.json().catch(() => ({ detail: response.statusText }));
	error(response.status, typeof data.detail === 'string' ? data.detail : fallback);
};

export const PUT: RequestHandler = async ({ request, cookies }) => {
	const file = (await request.formData()).get('file');
	if (!file || !(file instanceof File)) error(400, 'No file provided');

	// A copy of the file, not the incoming one: it cannot be forwarded as it is.
	const forwarded = new FormData();
	forwarded.append('file', new File([await file.arrayBuffer()], file.name, { type: file.type }));

	const response = await fetch(`${variables.BASE_URI}/api/v2/users/me/picture`, {
		method: 'PUT',
		headers: { cookie: authCookieHeader(cookies), Accept: 'application/json' },
		body: forwarded
	});
	if (!response.ok) await failure(response, 'Upload failed');
	return json(await response.json());
};

export const DELETE: RequestHandler = async ({ cookies }) => {
	const response = await fetch(`${variables.BASE_URI}/api/v2/users/me/picture`, {
		method: 'DELETE',
		headers: { cookie: authCookieHeader(cookies), Accept: 'application/json' }
	});
	if (!response.ok) await failure(response, 'Delete failed');
	return json({});
};
