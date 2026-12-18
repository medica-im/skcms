/** The entries an entry's page shows. See entryNeighbours.test.ts. */
import { getMemberships } from '#lib/components/Directory/directory.ts';
import type { Entry, EntryFull } from '#lib/store/directoryStoreInterface.ts';

export type EntryNeighbours = {
	memberships: Entry[] | null;
	affiliates: Entry[];
	listed: Entry | undefined;
};

export function entryNeighbours(
	entries: Entry[] | undefined,
	fullentry: Pick<EntryFull, 'uid' | 'memberships'>,
	slug: string
): EntryNeighbours {
	const all = entries ?? [];
	return {
		memberships: fullentry.memberships ? getMemberships(all, fullentry.memberships) : null,
		affiliates: all.filter((e) => e.memberships?.includes(fullentry.uid) && e.uid !== fullentry.uid),
		listed: all.find((e) => e.entrySlug === slug)
	};
}
