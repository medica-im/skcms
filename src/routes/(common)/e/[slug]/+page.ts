import type { PageLoad } from './$types';
import { variables } from '#lib/utils/constants.ts';
import DefaultComponent from '#lib/components/Directory/EffectorContact.svelte';
import CareHomePage from '#lib/Directory/CareHomePage.svelte';
import UsldPage from '#lib/Directory/UsldPage.svelte';
import { browserEntries } from '#lib/entries/loadEntries.ts';
import { entryNeighbours, type EntryNeighbours } from '#lib/entries/entryNeighbours.ts';
import { error } from '@sveltejs/kit';
import { browser } from '$app/env';
import { fetchCareHome } from '#lib/utils/fetchCareHome.ts';
import type { EntryFull, Entry } from '#lib/store/directoryStoreInterface.ts';
import { base } from '#lib/utils/base.ts';
import { entryCanonicalUrl, entryDescription, entryTitle } from '#lib/seo/entryMeta.ts';
import { entryImageUrl, entryJsonLd } from '#lib/seo/entryJsonLd.ts';

export const load: PageLoad = async ({ fetch, params, depends, parent, data, url }) => {
	depends('entry:now');
	const { user } = await parent();
	let componentData;
	let component;
	let fullentry: EntryFull | undefined;
	let neighbours: EntryNeighbours = {
		memberships: data.memberships,
		affiliates: data.affiliates,
		listed: data.listed
	};
	// Only a signed-in editor's page holds the whole list (see page.server.test.ts).
	let entries: Entry[] | undefined = data.entries;
	// Always the server load's answer, on both branches below. Resolving the
	// owner/creator users needs the request's cookies, which exist only on the
	// server, and the client-side refetch of the entry does not change who owns
	// it. See resolveOwnerCreator for why this is not a remote query.
	const users = data?.users ?? [];
	if (browser && import.meta.env.PROD) {
		const url = `${variables.BASE_URI}/api/v2/fullentries/slug/${params.slug}`;
		const res = await fetch(url, {
			credentials: 'include',
			method: 'GET',
			headers: { 'content-type': 'application/json' }
		});
		if (!res.ok) {
			console.error('fetch error in PageLoad', res.status);
			error(res.status, {
				message: 'Une erreur est survenue.',
				code: res.status
			});
		}
		fullentry = (await res.json()) as EntryFull;
		const refetched = await browserEntries(fetch);
		if (refetched) {
			neighbours = entryNeighbours(refetched, fullentry, params.slug);
			entries = user ? refetched : undefined;
		}
	} else {
		fullentry = data.fullentry;
	}
	const { memberships, affiliates, listed } = neighbours;
	const careHomeSlugArray = ['ehpad', 'usld'];
	if (careHomeSlugArray.includes(fullentry.effector_type.slug)) {
		const careHomeData = await fetchCareHome(fetch, fullentry.effector_uid);

		componentData = { fullentry, careHomeData, memberships, users };

		if (fullentry.effector_type.slug == 'ehpad') {
			component = CareHomePage;
		} else if (fullentry.effector_type.slug == 'usld') {
			component = UsldPage;
		}
	} else {
		component = DefaultComponent;
		componentData = {
			fullentry,
			memberships,
			affiliates,
			users,
			// From the server load only: the permission is per user and needs
			// the request's cookies, like users above.
			typeEdit: data?.typeEdit ?? null,
			slugEdit: data?.slugEdit ?? null,
			quality: data?.quality ?? [],
			schedules: data?.schedules ?? []
		};
	}
	// The list row carries what the full entry lacks: the type's raw_label
	// (the acronym the title prefers) and the department.
	const metaSource = {
		...fullentry,
		effector_type: { ...fullentry.effector_type, raw_label: listed?.effector_type?.raw_label },
		department: listed?.department
	};
	// The public origin, never variables.BASE_URI: that is the backend's
	// address, and made every unipa.fr/annuaire entry page declare
	// https://ipa.medica.im/e/<slug> as its real address.
	const canonicalUrl = entryCanonicalUrl(url.origin, base(), params.slug);
	const title = entryTitle(metaSource);
	const description = entryDescription(metaSource);
	const site = { origin: url.origin, base: base() };
	return {
		...(entries && { entries }),
		componentData,
		component,
		canonicalUrl,
		title,
		description,
		jsonLd: entryJsonLd(fullentry, {
			...site,
			canonicalUrl,
			schedules: data?.schedules ?? []
		}),
		// The share card, which also carries the page's one meta description.
		card: {
			title,
			description,
			image_url: entryImageUrl(fullentry, site),
			image_alt: fullentry.name
		}
	};
};
