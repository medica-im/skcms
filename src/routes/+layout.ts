import { checkVersion } from '#lib/version.ts';
import { getSituationsV2 } from '#lib/store/directoryStore.ts';
import type { Situation } from '#lib/store/directoryStoreInterface.ts';
import type { LayoutLoad } from './$types';
import { browser } from '$app/env';

export const load: LayoutLoad = async ({ fetch, data, depends }) => {
	checkVersion();
	// Re-run whenever the session changes (sign in / sign out). The entries are
	// not loaded here: only the routes that show them load them
	// (lib/entries/loadEntries.ts).
	depends('app:session');

	let situations: Situation[] | undefined;
	if (browser && import.meta.env.PROD && data.directory?.inputField.situation) {
		situations = await getSituationsV2(fetch);
	}

	// Everything the server load returned, then what this one refetches in the
	// browser. Listed by hand, a key this load forgot never reached page.data:
	// `theme` once, then the site's sharing card.
	return {
		...data,
		situations: situations || data.situations
	};
};
