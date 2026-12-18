import { describe, expect, it } from 'vitest';
import { isHttpError, isRedirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { requireMember } from './requireMember';

const event = (session: object | null, role?: string) => ({
	url: new URL('https://example.org/reserved/page'),
	locals: { auth: async () => session },
	parent: async () => ({ user: role ? { role, email: 'someone@example.org' } : undefined })
});

const thrown = async (promise: Promise<unknown>) => {
	try {
		await promise;
	} catch (e) {
		return e;
	}
	return undefined;
};

describe('requireMember', () => {
	it('sends an anonymous visitor to sign in, then back to the page', async () => {
		const e = await thrown(requireMember(event(null), 'reserved-forbidden'));
		expect(isRedirect(e)).toBe(true);
		expect(isRedirect(e) && e.location).toBe(`${resolve('/signin')}?redirectTo=/reserved/page`);
	});

	it.each(['registered', 'anonymous'])('refuses a signed-in %s user with a 403 naming them', async (role) => {
		const e = await thrown(requireMember(event({ user: {} }, role), 'reserved-forbidden'));
		expect(isHttpError(e) && e.status).toBe(403);
		expect(isHttpError(e) && e.body).toMatchObject({
			type: 'reserved-forbidden',
			email: 'someone@example.org'
		});
	});

	it('refuses a signed-in user whose role is unknown', async () => {
		const e = await thrown(requireMember(event({ user: {} }), 'reserved-forbidden'));
		expect(isHttpError(e) && e.status).toBe(403);
	});

	it.each(['staff', 'administrator', 'superuser'])('lets %s through', async (role) => {
		await expect(requireMember(event({ user: {} }, role), 'reserved-forbidden')).resolves.toBeUndefined();
	});
});
