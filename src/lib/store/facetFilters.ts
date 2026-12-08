import {
	AUDIENCES,
	CARE_LEVELS,
	WHO_CAN_CONTACT,
	type Entry,
	type EntryFacets
} from './directoryStoreInterface.ts';

/**
 * Selectors over what an entry stores about who it is for and who may contact it.
 *
 * Every facet is optional and null means unknown, never "no": a selector that
 * narrows over-includes, so a gap in the data drops nobody. The two switches (free,
 * anonymous) promise a property, so they keep only what is known to have it: nobody
 * records "paid", and an entry not known to be free is not free for the person asking.
 *
 * A directory offers a selector only once its settings enable it (`facet_selectors`),
 * and then only when the listed entries could be narrowed by it. A few entries carrying
 * a facet in a directory not about it, an IPA in a CSAPA among IPAs, never show a chip.
 */
export type Access = (typeof WHO_CAN_CONTACT)[number];

export interface FacetSelection {
	/** The patient's age in whole years; null is no age chosen. */
	age: number | null;
	/** What the patient, or the professional asking, can do: see ACCESS below. */
	access: Access | null;
	careLevels: EntryFacets['care_levels'] & {};
	audiences: EntryFacets['audiences'] & {};
	free: boolean;
	anonymous: boolean;
}

export const NO_FACETS: FacetSelection = {
	age: null,
	access: null,
	careLevels: [],
	audiences: [],
	free: false,
	anonymous: false
};

/**
 * The selectors, in the order a professional with a patient uses them. How to reach an
 * entry (access_modes) is not one: one picks a resource for a reason, then uses whatever
 * means it offers, which its page shows.
 */
const ORDER = ['age', 'access', 'careLevels', 'audiences', 'free', 'anonymous'] as const;
export type SelectorKey = (typeof ORDER)[number];

/**
 * What each choice of the access selector reaches. A patient alone reaches what is open
 * to anyone; a patient with a doctor's letter also reaches what needs one; what is
 * reserved to professionals (coordination, téléexpertise, a resource centre) is its own
 * choice, not a superset of the others.
 */
const ACCESS: Record<Access, readonly Access[]> = {
	anyone: ['anyone'],
	referral: ['anyone', 'referral'],
	professionals: ['professionals']
};

const VOCABULARY = {
	careLevels: CARE_LEVELS,
	audiences: AUDIENCES,
	access: WHO_CAN_CONTACT
} as const;

const FIELD = {
	careLevels: 'care_levels',
	audiences: 'audiences',
	access: 'who_can_contact'
} as const;

const MAX_AGE = 120;

const inAgeRange = (entry: Entry, age: number) =>
	(entry.age_min == null || entry.age_min <= age) &&
	(entry.age_max == null || age <= entry.age_max);

const anyOf = (known: readonly string[] | null | undefined, chosen: readonly string[]) =>
	!chosen.length || known == null || chosen.some((value) => known.includes(value));

/** The entries every chosen selector lets through; an entry's unknown facet always passes. */
export const filterByFacets = (entries: Entry[], selection: FacetSelection): Entry[] => {
	const { age, access, careLevels, audiences, free, anonymous } = selection;
	if (
		age === null &&
		access === null &&
		!careLevels.length &&
		!audiences.length &&
		!free &&
		!anonymous
	) {
		return entries;
	}
	return entries.filter(
		(entry) =>
			(age === null || inAgeRange(entry, age)) &&
			(access === null ||
				entry.who_can_contact == null ||
				ACCESS[access].includes(entry.who_can_contact)) &&
			anyOf(entry.care_levels, careLevels) &&
			anyOf(entry.audiences, audiences) &&
			(!free || entry.free === true) &&
			(!anonymous || entry.anonymous_care === true)
	);
};

const valuesOf = (entry: Entry, key: keyof typeof FIELD): string[] => {
	const stored = entry[FIELD[key]];
	return stored == null ? [] : Array.isArray(stored) ? stored : [stored];
};

/** The values of a selector that the entries carry, in the vocabulary's order, with how many entries carry each. */
export const optionsOf = (
	entries: Entry[],
	key: keyof typeof FIELD
): { value: string; count: number }[] => {
	const counts = new Map<string, number>();
	for (const entry of entries) {
		for (const value of new Set(valuesOf(entry, key))) {
			counts.set(value, (counts.get(value) ?? 0) + 1);
		}
	}
	return (VOCABULARY[key] as readonly string[])
		.filter((value) => counts.has(value))
		.map((value) => ({ value, count: counts.get(value)! }));
};

const CLEARED = { careLevels: [], audiences: [], access: null } as const;

/**
 * What a selector offers given every other selector: its own choice is left out, so
 * the values one could switch to stay reachable, and only what the others let through
 * is counted.
 */
export const facetCountsOf = (
	entries: Entry[],
	selection: FacetSelection,
	key: keyof typeof FIELD
): { value: string; count: number }[] =>
	optionsOf(filterByFacets(entries, { ...selection, [key]: CLEARED[key] }), key);

/** How many entries the other selectors leave once a switch (free, anonymous) is turned on. */
export const booleanCountOf = (
	entries: Entry[],
	selection: FacetSelection,
	key: 'free' | 'anonymous'
): number => filterByFacets(entries, { ...selection, [key]: true }).length;

export interface AgeBand {
	/** The first age of the band; any age of it selects the same entries. */
	from: number;
	/** The last age of the band, null for the open last band. */
	to: number | null;
	/** The entries that cover the band; one of unknown age covers all. */
	count: number;
}

/**
 * The age ranges worth telling apart among these entries: cut where an entry starts or
 * stops (`age_min`, `age_max + 1`), so every entry covers a whole band or none of it.
 */
export const ageBandsOf = (entries: Entry[]): AgeBand[] => {
	const cuts = new Set([0]);
	for (const entry of entries) {
		if (entry.age_min != null && entry.age_min > 0 && entry.age_min <= MAX_AGE) {
			cuts.add(entry.age_min);
		}
		if (entry.age_max != null && entry.age_max + 1 <= MAX_AGE) {
			cuts.add(entry.age_max + 1);
		}
	}
	const starts = [...cuts].sort((a, b) => a - b);
	return starts.map((from, index) => ({
		from,
		to: index + 1 < starts.length ? starts[index + 1] - 1 : null,
		count: entries.filter((entry) => inAgeRange(entry, from)).length
	}));
};

const distinct = (entries: Entry[], key: keyof typeof FIELD) => optionsOf(entries, key).length;

/** A directory's setting names the selectors as the backend does; the selection says `careLevels`. */
const SETTING_NAME: Record<string, SelectorKey> = {
	age: 'age',
	access: 'access',
	care_levels: 'careLevels',
	audiences: 'audiences',
	free: 'free',
	anonymous: 'anonymous'
};

/** The selectors a directory's settings enable, in the order they are used; a name it does not know is ignored. */
export const selectorKeysOf = (names: readonly string[]): SelectorKey[] =>
	ORDER.filter((key) => names.some((name) => SETTING_NAME[name] === key));

/** The selection with only the enabled selectors kept: a stale choice in the URL must not filter what nothing shows. */
export const onlyEnabled = (
	selection: FacetSelection,
	enabled: readonly SelectorKey[]
): FacetSelection => {
	const on = (key: SelectorKey) => enabled.includes(key);
	return {
		age: on('age') ? selection.age : NO_FACETS.age,
		access: on('access') ? selection.access : NO_FACETS.access,
		careLevels: on('careLevels') ? selection.careLevels : NO_FACETS.careLevels,
		audiences: on('audiences') ? selection.audiences : NO_FACETS.audiences,
		free: on('free') ? selection.free : NO_FACETS.free,
		anonymous: on('anonymous') ? selection.anonymous : NO_FACETS.anonymous
	};
};

/** The enabled selectors that could narrow these entries, in the order they are used. */
export const selectorsShown = (entries: Entry[], enabled: readonly SelectorKey[]): SelectorKey[] =>
	ORDER.filter((key) => {
		if (!enabled.includes(key)) return false;
		switch (key) {
			case 'age':
				return entries.some((entry) => entry.age_min != null || entry.age_max != null);
			case 'free':
				return entries.some((entry) => entry.free === true);
			case 'anonymous':
				return entries.some((entry) => entry.anonymous_care === true);
			default:
				return distinct(entries, key) > 1;
		}
	});
