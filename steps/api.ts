import { createSessionCookie, sessionCookieName, type TestRole } from '../tests/fixtures/session';

/** A call to the backend as a role of the test users, through the origin of the site under test. */
export async function api(baseURL: string, role: TestRole, method: string, path: string, body?: unknown): Promise<Response> {
	const origin = new URL(baseURL).origin;
	return fetch(`${origin}/api/v2${path}`, {
		method,
		headers: {
			Accept: 'application/json',
			'Content-Type': 'application/json',
			Cookie: `${sessionCookieName(origin)}=${await createSessionCookie(role, origin)}`
		},
		body: body === undefined ? undefined : JSON.stringify(body)
	});
}
