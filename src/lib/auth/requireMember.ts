import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { userRoles } from './roles';

type ReservedEvent = {
	url: URL;
	locals: { auth: () => Promise<{ user?: { email?: string | null } } | null> };
	parent: () => Promise<{ user?: { role?: string; email?: string } | null }>;
};

/**
 * A page for staff, administrators and superusers only.
 *
 * An anonymous visitor is sent to sign in and back. A signed-in user below staff
 * gets a 403 whose `type` lets the page's +error.svelte explain how to ask for
 * access, and whose `email` tells them which account to name.
 */
export async function requireMember({ url, locals, parent }: ReservedEvent, type: string) {
	const session = await locals.auth();
	if (!session) {
		redirect(303, resolve(`signin?redirectTo=${url.pathname}`));
	}
	const { user } = await parent();
	if (!userRoles(user?.role).Member) {
		error(403, {
			message: 'Access restricted to staff members',
			type,
			email: user?.email ?? session.user?.email ?? ''
		});
	}
}
