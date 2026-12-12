import { getRequestEvent, query, command } from '$app/server';
import * as z from 'zod';
import { authReq } from '#lib/utils/request.ts';
import { variables } from '#lib/utils/constants.ts';
import { FACET_SELECTOR_NAMES, type DirectorySettings } from '#lib/interfaces/v2/directory.ts';

/**
 * This site's directories with their settings — superusers and administrators.
 *
 * Argumentless on purpose: a form or command auto-refresh re-runs every query,
 * and one with an argument loses it and fails its schema.
 *
 * `null` when the list could not be had, which the page says in words — not an
 * empty list, which would read as "this site has no directory".
 */
export const getDirectorySettings = query(async (): Promise<DirectorySettings[] | null> => {
	const { cookies } = getRequestEvent();
	const url = `${variables.BASE_URI}/api/v2/directories`;
	const response = await fetch(authReq(url, 'GET', cookies));
	if (response.ok) {
		return (await response.json()) as DirectorySettings[];
	}
	console.error(`Failed to fetch directories: ${response.status} ${response.statusText}`);
	return null;
});

export type DirectoryUpdateResult = {
	success: boolean;
	status: number;
	detail?: string;
	/** The directory as the server has it after the change. */
	directory?: DirectorySettings;
};

const ListOwnerEntry = z.object({
	uid: z.string(),
	list_owner_entry: z.boolean()
});

/** PATCH /directories/{uid} with only the settings to change. */
async function patchDirectory(
	uid: string,
	body: Record<string, unknown>
): Promise<DirectoryUpdateResult> {
	const { cookies } = getRequestEvent();
	const url = `${variables.BASE_URI}/api/v2/directories/${uid}`;
	const response = await fetch(authReq(url, 'PATCH', cookies, JSON.stringify(body)));
	if (response.ok) {
		await getDirectorySettings().refresh();
		return { success: true, status: response.status };
	}
	let detail: string | undefined;
	try {
		detail = (await response.json())?.detail;
	} catch {
		detail = undefined;
	}
	console.error(`PATCH ${url} -> ${response.status} ${response.statusText}`);
	return { success: false, status: response.status, detail };
}

/** Whether the directory lists its owner (the organization's entry). The backend clears the caches. */
export const setListOwnerEntry = command(ListOwnerEntry, ({ uid, list_owner_entry }) =>
	patchDirectory(uid, { list_owner_entry })
);

const MinimumRole = z.object({
	uid: z.string(),
	minimum_role: z.enum(['anonymous', 'staff', 'administrator', 'superuser'])
});

/**
 * The least role that may see a sibling directory — superusers only. The
 * backend refuses it on the site's main directory (409) and drops its cached
 * lookups, so it applies at once.
 */
export const setDirectoryMinimumRole = command(MinimumRole, ({ uid, minimum_role }) =>
	patchDirectory(uid, { minimum_role })
);

const QualityBox = z.object({
	uid: z.string(),
	quality_box: z.enum(['off', 'superuser', 'administrator', 'owner'])
});

/**
 * Who sees « À corriger sur cette fiche » on this directory's entries — superusers only, like the
 * other switches here: the backend refuses anyone else.
 */
export const setDirectoryQualityBox = command(QualityBox, ({ uid, quality_box }) =>
	patchDirectory(uid, { quality_box })
);

const CardDisplayChange = z.object({
	uid: z.string(),
	card_address: z.enum(['link', 'address']).optional(),
	list_navigation: z.boolean().optional(),
	card_name_and_label: z.boolean().optional()
});

/**
 * How the cards of a directory show an entry's place, whether the full
 * address carries map buttons, and whether a card shows an entry's name and
 * label together — superusers and administrators. Only what is
 * sent changes. The cards read it from the directory endpoint at each page
 * load, so there is no cache to clear.
 */
export const setCardDisplay = command(CardDisplayChange, ({ uid, ...change }) =>
	patchDirectory(uid, change)
);

const FacetSelectorsChange = z.object({
	uid: z.string(),
	facet_selectors: z.array(z.enum(FACET_SELECTOR_NAMES))
});

/**
 * The facet selectors a directory's list offers — superusers and administrators.
 * The whole list each time, in any order: an empty one turns them all off. The
 * list reads it from the directory endpoint at each page load, so there is no
 * cache to clear.
 */
export const setFacetSelectors = command(FacetSelectorsChange, ({ uid, facet_selectors }) =>
	patchDirectory(uid, { facet_selectors })
);

const TitleChange = z.object({
	uid: z.string(),
	title: z.string().max(120)
});

/**
 * What a directory's page calls itself — superusers and administrators. Blank
 * removes it, and the page falls back to the display name.
 */
export const setTitle = command(TitleChange, ({ uid, title }) => patchDirectory(uid, { title }));

/**
 * The categories a directory offers at entry creation — superusers and
 * administrators. One change at a time, never "replace with this set": two
 * administrators editing at once must not overwrite each other. Empty means
 * every category, the default.
 */
async function changeOfferedTypes(
	method: 'POST' | 'DELETE',
	path: string,
	body: object | null = null
): Promise<DirectoryUpdateResult> {
	const { cookies } = getRequestEvent();
	const url = `${variables.BASE_URI}/api/v2/directories/${path}`;
	const response = await fetch(authReq(url, method, cookies, body && JSON.stringify(body)));
	if (response.ok) {
		// Returned rather than refreshed into getDirectorySettings: the page
		// awaits that query, and while its refresh was pending the widget's
		// DOM stopped updating — the picker kept showing the category just
		// added, so a second one could not be chosen.
		const directory = (await response.json()) as DirectorySettings;
		return { success: true, status: response.status, directory };
	}
	console.error(`${method} ${url} -> ${response.status} ${response.statusText}`);
	return { success: false, status: response.status };
}

const OfferedType = z.object({ uid: z.string(), effector_type: z.string() });

export const offerEffectorType = command(OfferedType, async ({ uid, effector_type }) =>
	changeOfferedTypes('POST', `${uid}/effector-types`, { effector_type })
);

export const withdrawEffectorType = command(OfferedType, async ({ uid, effector_type }) =>
	changeOfferedTypes('DELETE', `${uid}/effector-types/${encodeURIComponent(effector_type)}`)
);

export const withdrawAllEffectorTypes = command(z.object({ uid: z.string() }), async ({ uid }) =>
	changeOfferedTypes('DELETE', `${uid}/effector-types`)
);
