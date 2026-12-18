import { error } from '@sveltejs/kit';
import { filterEntries } from './directory.ts';
import { genderedLabel } from '#lib/store/directoryStore.ts';
import type { Entry } from '#lib/store/directoryStoreInterface.ts';
import type { Labels } from '#lib/interfaces/label.interace.ts';
import { browserView, serverView } from '#lib/entries/loadEntries.ts';

/**
 * The data for /annuaire/[slug]: the organization's members of one effector
 * type. 404 when no member has that type — a person's name typed after
 * /annuaire/ included.
 */
export function effectorTypePage(
	slug: string,
	{
		organization,
		entries,
		labels
	}: { organization: { uid: string }; entries: Entry[]; labels: Labels }
) {
	const members = filterEntries(entries, true, organization.uid) ?? [];
	const uid = members.find((e) => e.effector_type.slug == slug)?.effector_type.uid;
	if (uid === undefined) error(404, 'Not found');
	const types = [uid];
	const filtered = filterEntries(members, null, null, types) ?? [];
	return {
		entries: filtered,
		slug,
		types,
		label: genderedLabel(filtered, labels, slug)
	};
}

type PageEvent = { params: { slug?: string }; parent: () => Promise<Record<string, any>> };

async function pageOf({ params, parent }: PageEvent) {
	const { organization, labels } = await parent();
	if (organization === undefined) throw new Error('organization undefined');
	if (labels === undefined) throw new Error('labels undefined');
	return (entries: Entry[]) => effectorTypePage(params.slug ?? '', { organization, entries, labels });
}

/** /annuaire/[slug]'s +page.server.ts: the page carries that occupation's members only. */
export async function effectorTypeServerLoad(event: PageEvent & Parameters<typeof serverView>[0]) {
	return serverView(event, await pageOf(event));
}

/** /annuaire/[slug]'s +page.ts. */
export async function effectorTypeUniversalLoad(
	event: PageEvent & Parameters<typeof browserView>[0] & { data: ReturnType<typeof effectorTypePage> }
) {
	return browserView(event, await pageOf(event), event.data);
}
