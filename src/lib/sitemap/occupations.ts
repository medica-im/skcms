/**
 * The occupation pages (`/annuaire/{type}`) a site's sitemap lists.
 *
 * They are the links Organization/Occupations.svelte shows on the home page, so the set comes
 * from the same function (cardCatEntries) and the same setting: a directory with `type_slug`
 * off has no such pages to link, whatever its skvar still carries.
 */
import { base } from '#lib/utils/base.ts';
import { cardCatEntries } from '#lib/components/Directory/directory.ts';
import type { Labels } from '#lib/interfaces/label.interace.ts';
import type { Entry } from '#lib/store/directoryStoreInterface.ts';
import type { SitemapUrl } from './sitemap';

export interface OccupationSetting {
	/** The organization whose team the home page shows. */
	orgUid: string;
	/** `directory.setting.path || '/'`. */
	dirPath: string;
	/** `directory.setting.type_slug`. */
	typeSlug: boolean;
}

export function occupationUrls(
	origin: string,
	entries: Entry[],
	labels: Labels,
	{ orgUid, dirPath, typeSlug }: OccupationSetting
): SitemapUrl[] {
	if (!typeSlug) return [];
	const occupations = cardCatEntries(entries, labels, true, orgUid);
	if (!occupations) return [];
	const directory = dirPath === '/' ? '' : dirPath;
	const urls: SitemapUrl[] = [];
	for (const group of occupations.values()) {
		const slug = group[0]?.effector_type?.slug;
		if (!slug) continue;
		const latest = Math.max(...group.map((entry) => entry.updatedAt ?? 0));
		urls.push({
			loc: `${origin}${base()}${directory}/${slug}`,
			lastmod: latest ? new Date(latest).toISOString() : undefined
		});
	}
	return urls;
}
