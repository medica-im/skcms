import { ORIGIN } from '#lib/utils/origin.ts';
import type { Effector } from '$src/lib/interfaces/v2/effector';
import type { PageLoad } from './$types';
import { entriesUniversalLoad } from '#lib/entries/loadEntries.ts';
import type { User } from '$src/lib/interfaces/user.interface';

export const load: PageLoad = async (event) => {
	const { data } = event;
	return {
		effectors: data.effectors,
		user: data.user,
		session: data.session,
		entries: (await entriesUniversalLoad(event)).entries
	};
};
