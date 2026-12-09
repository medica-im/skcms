import { TSGhostAdminAPI } from '@ts-ghost/admin-api';
import { GHOST_ADMIN_API_KEY } from '$app/env/private';
import { PUBLIC_BLOG_URI } from '$app/env/public';
import { error, fail } from '@sveltejs/kit';
import { verifyAltcha } from '#lib/Altcha/verify.ts';
import { isDottedGmail, isHoneypotFilled } from '#lib/Ghost/signup-guard.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	error(405, 'Method Not Allowed');
};

export const actions = {
	default: async (event) => {
		const data = await event.request.formData();
		const formEntries = Object.fromEntries(data.entries());
		const email = formEntries.email;
		const name = formEntries.name;
		if (isHoneypotFilled(data) || isDottedGmail(String(email ?? ''))) {
			return { success: true };
		}
		if (!(await verifyAltcha(event.fetch, data.get('altcha')))) {
			return fail(400, {
				success: false,
				errors: [{ message: 'Proof of work failed', type: 'AltchaError', context: 'altcha' }]
			});
		}
		const api = new TSGhostAdminAPI(PUBLIC_BLOG_URI, GHOST_ADMIN_API_KEY, 'v5.0');
		const memberAdd = await api.members.add(
			{ name: name as string, email: email as string },
			{ send_email: true }
		);
		if (memberAdd.success == false) {
			return fail(401, memberAdd);
		}
		return memberAdd;
	}
} satisfies Actions;
