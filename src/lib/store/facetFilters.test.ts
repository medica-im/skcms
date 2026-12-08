/**
 * The facet selectors: who an entry is for and how to reach it.
 *
 * Every facet is optional and null means unknown, never "no": a selector that
 * narrows over-includes, so a gap in the data drops nobody. The two switches (free,
 * anonymous) promise a property, so they keep only what is known to have it: nobody
 * records "paid", and an entry not known to be free is not free for the person asking.
 *
 * A directory offers a selector only once its settings enable it, and then only when
 * the listed entries could actually be narrowed by it.
 */
import { describe, it, expect } from 'vitest';
import {
	NO_FACETS,
	filterByFacets,
	selectorsShown,
	selectorKeysOf,
	onlyEnabled,
	optionsOf,
	facetCountsOf,
	booleanCountOf,
	ageBandsOf,
	type FacetSelection,
	type SelectorKey
} from './facetFilters.ts';
import { makeEntry } from './directoryStore.fixtures.ts';
import type { EntryFacets } from './directoryStoreInterface.ts';

const entry = (uid: string, facets: Partial<EntryFacets> = {}) => makeEntry({ uid, facets });
const uids = (entries: { uid: string }[]) => entries.map((e) => e.uid);
const select = (patch: Partial<FacetSelection>): FacetSelection => ({ ...NO_FACETS, ...patch });

const ALL: SelectorKey[] = ['age', 'access', 'careLevels', 'audiences', 'free', 'anonymous'];
const shown = (entries: ReturnType<typeof entry>[], enabled: SelectorKey[] = ALL) =>
	selectorsShown(entries, enabled);

describe('no selection', () => {
	it('keeps every entry, the same array', () => {
		const entries = [entry('a'), entry('b', { age_min: 18 })];
		expect(filterByFacets(entries, NO_FACETS)).toBe(entries);
	});
});

describe('age of the patient', () => {
	const entries = [
		entry('teens', { age_min: 12, age_max: 17 }),
		entry('adults', { age_min: 18 }),
		entry('children', { age_max: 11 }),
		entry('everyone', { age_min: 0 }),
		entry('unknown')
	];

	it('matches inclusive bounds, an open bound and an unknown age range', () => {
		expect(uids(filterByFacets(entries, select({ age: 16 })))).toEqual([
			'teens',
			'everyone',
			'unknown'
		]);
		expect(uids(filterByFacets(entries, select({ age: 17 })))).toEqual([
			'teens',
			'everyone',
			'unknown'
		]);
		expect(uids(filterByFacets(entries, select({ age: 18 })))).toEqual([
			'adults',
			'everyone',
			'unknown'
		]);
	});

	it('does not drop a 90-year-old from an adults service', () => {
		expect(uids(filterByFacets(entries, select({ age: 90 })))).toContain('adults');
	});

	it('treats age 0 as a number, not as no selection', () => {
		expect(uids(filterByFacets(entries, select({ age: 0 })))).toEqual([
			'children',
			'everyone',
			'unknown'
		]);
	});
});

describe('access (who may contact)', () => {
	const entries = [
		entry('open', { who_can_contact: 'anyone' }),
		entry('letter', { who_can_contact: 'referral' }),
		entry('pros', { who_can_contact: 'professionals' }),
		entry('unknown')
	];

	it('a patient alone reaches what is open to anyone', () => {
		expect(uids(filterByFacets(entries, select({ access: 'anyone' })))).toEqual([
			'open',
			'unknown'
		]);
	});

	it('a patient with a letter reaches what is open to anyone or on referral', () => {
		expect(uids(filterByFacets(entries, select({ access: 'referral' })))).toEqual([
			'open',
			'letter',
			'unknown'
		]);
	});

	it('professionals only: what is reserved to them', () => {
		expect(uids(filterByFacets(entries, select({ access: 'professionals' })))).toEqual([
			'pros',
			'unknown'
		]);
	});
});

describe('multi-valued facets', () => {
	const entries = [
		entry('urgent', { care_levels: ['emergency'], audiences: ['students'] }),
		entry('both', { care_levels: ['primary', 'secondary'], audiences: ['parents'] }),
		entry('none', { care_levels: [] }),
		entry('unknown')
	];

	it('keeps an entry that carries any chosen value, and the unknown ones', () => {
		expect(
			uids(filterByFacets(entries, select({ careLevels: ['emergency', 'secondary'] })))
		).toEqual(['urgent', 'both', 'unknown']);
	});

	it('an entry known to carry nothing is not an unknown one', () => {
		expect(uids(filterByFacets(entries, select({ careLevels: ['emergency'] })))).not.toContain(
			'none'
		);
	});

	it('works the same for audiences', () => {
		expect(uids(filterByFacets(entries, select({ audiences: ['parents'] })))).toEqual([
			'both',
			'none',
			'unknown'
		]);
	});
});

describe('free and anonymous', () => {
	const entries = [
		entry('free', { free: true, anonymous_care: true }),
		entry('paid', { free: false, anonymous_care: false }),
		entry('unknown')
	];

	it('keeps only what is known to be free, an unknown entry is not', () => {
		expect(uids(filterByFacets(entries, select({ free: true })))).toEqual(['free']);
		expect(uids(filterByFacets(entries, select({ anonymous: true })))).toEqual(['free']);
	});

	it('does not need an entry known to be paid: nobody records "paid"', () => {
		const onlyYes = [entry('free', { free: true }), entry('unknown')];
		expect(uids(filterByFacets(onlyYes, select({ free: true })))).toEqual(['free']);
	});

	it('both switches together keep what is free and anonymous', () => {
		const some = [
			entry('both', { free: true, anonymous_care: true }),
			entry('free-only', { free: true }),
			entry('anonymous-only', { anonymous_care: true })
		];
		expect(uids(filterByFacets(some, select({ free: true, anonymous: true })))).toEqual(['both']);
	});
});

describe('the selectors a directory enables', () => {
	it('names are the directory settings\' own, care_levels included', () => {
		expect(selectorKeysOf(['age', 'access', 'care_levels', 'audiences', 'free', 'anonymous'])).toEqual(
			ALL
		);
	});

	it('an unknown name is ignored', () => {
		expect(selectorKeysOf(['price', 'free'])).toEqual(['free']);
	});

	it('a choice in a selector the directory does not offer filters nothing', () => {
		const chosen = select({ free: true, age: 30, audiences: ['students'] });
		expect(onlyEnabled(chosen, ['free'])).toEqual(select({ free: true }));
		expect(onlyEnabled(chosen, [])).toEqual(NO_FACETS);
	});

	it('keeps the choice of an enabled selector as it was', () => {
		const chosen = select({ access: 'referral', careLevels: ['primary'] });
		expect(onlyEnabled(chosen, ['access', 'careLevels'])).toEqual(chosen);
	});
});

describe('selectors combine', () => {
	it('an entry must pass every chosen selector', () => {
		const entries = [
			entry('both', { age_min: 16, audiences: ['students'] }),
			entry('wrong-audience', { age_min: 16, audiences: ['parents'] }),
			entry('too-young-only', { age_min: 18, audiences: ['students'] })
		];
		expect(uids(filterByFacets(entries, select({ age: 16, audiences: ['students'] })))).toEqual([
			'both'
		]);
	});
});

describe('which selectors show', () => {
	it('none when the entries store no facets', () => {
		expect(shown([entry('a'), entry('b')])).toEqual([]);
	});

	it('age shows when any entry has a bound', () => {
		expect(shown([entry('a'), entry('b', { age_min: 16 })])).toContain('age');
	});

	it('a single-valued facet needs two distinct values to narrow anything', () => {
		const same = [
			entry('a', { who_can_contact: 'anyone' }),
			entry('b', { who_can_contact: 'anyone' })
		];
		expect(shown(same)).not.toContain('access');
		const differ = [
			entry('a', { who_can_contact: 'anyone' }),
			entry('b', { who_can_contact: 'referral' })
		];
		expect(shown(differ)).toContain('access');
	});

	it('a multi-valued facet needs two distinct values across the entries', () => {
		const one = [entry('a', { audiences: ['students'] }), entry('b', { audiences: ['students'] })];
		expect(shown(one)).not.toContain('audiences');
		const two = [entry('a', { audiences: ['students'] }), entry('b', { audiences: ['parents'] })];
		expect(shown(two)).toContain('audiences');
	});

	it('never offers how to reach an entry: one picks a resource for a reason, then uses whatever means it offers', () => {
		const differ = [
			entry('a', { access_modes: ['phone'] }),
			entry('b', { access_modes: ['walk_in'] })
		];
		expect(shown(differ)).toEqual([]);
	});

	it('free shows once one entry is known to be free, whether or not any is known to be paid', () => {
		expect(shown([entry('a', { free: true }), entry('b')])).toContain('free');
		expect(shown([entry('a', { free: true }), entry('b', { free: false })])).toContain('free');
	});

	it('free does not show when no entry is known to be free', () => {
		expect(shown([entry('a'), entry('b')])).not.toContain('free');
		expect(shown([entry('a', { free: false }), entry('b')])).not.toContain('free');
	});

	it('anonymous follows the same rule', () => {
		expect(shown([entry('a', { anonymous_care: true }), entry('b')])).toContain('anonymous');
		expect(shown([entry('a', { anonymous_care: false }), entry('b')])).not.toContain('anonymous');
	});

	it('nothing shows that the directory has not enabled, whatever its entries hold', () => {
		const entries = [
			entry('a', { age_min: 0, free: true, anonymous_care: true, audiences: ['students'] }),
			entry('b', { age_min: 18, free: false, audiences: ['parents'] })
		];
		expect(shown(entries, [])).toEqual([]);
		expect(shown(entries, ['audiences', 'free'])).toEqual(['audiences', 'free']);
	});

	it('a directory that enables none shows none, even with a few entries carrying facets', () => {
		const ipa = [entry('a', { free: true, anonymous_care: true }), entry('b', { free: false })];
		expect(shown(ipa, [])).toEqual([]);
	});

	it('comes back in the order a professional uses them', () => {
		const entries = [
			entry('a', {
				age_min: 0,
				who_can_contact: 'anyone',
				access_modes: ['phone'],
				care_levels: ['primary'],
				audiences: ['students'],
				free: true,
				anonymous_care: true
			}),
			entry('b', {
				age_min: 18,
				who_can_contact: 'referral',
				access_modes: ['walk_in'],
				care_levels: ['emergency'],
				audiences: ['parents'],
				free: false,
				anonymous_care: false
			})
		];
		expect(shown(entries)).toEqual([
			'age',
			'access',
			'careLevels',
			'audiences',
			'free',
			'anonymous'
		]);
	});
});

describe('options of a selector', () => {
	it('lists the values present, in the order of the vocabulary, with how many entries carry each', () => {
		const entries = [
			entry('a', { audiences: ['parents', 'students'] }),
			entry('b', { audiences: ['parents'] }),
			entry('c')
		];
		expect(optionsOf(entries, 'audiences')).toEqual([
			{ value: 'students', count: 1 },
			{ value: 'parents', count: 2 }
		]);
	});

	it('works for a single-valued facet', () => {
		const entries = [
			entry('a', { who_can_contact: 'referral' }),
			entry('b', { who_can_contact: 'anyone' }),
			entry('c', { who_can_contact: 'anyone' })
		];
		expect(optionsOf(entries, 'access')).toEqual([
			{ value: 'anyone', count: 2 },
			{ value: 'referral', count: 1 }
		]);
	});
});

describe('counts given the other selectors', () => {
	const entries = [
		entry('urgent-students', { care_levels: ['emergency'], audiences: ['students'] }),
		entry('primary-students', { care_levels: ['primary'], audiences: ['students'] }),
		entry('primary-parents', { care_levels: ['primary'], audiences: ['parents'] })
	];

	it('counts a selector over what every other selector lets through', () => {
		const selection = select({ audiences: ['parents'] });
		expect(facetCountsOf(entries, selection, 'careLevels')).toEqual([
			{ value: 'primary', count: 1 }
		]);
	});

	it('leaves the selector\'s own choice out, so its other values stay reachable', () => {
		const selection = select({ careLevels: ['emergency'] });
		expect(facetCountsOf(entries, selection, 'careLevels')).toEqual([
			{ value: 'emergency', count: 1 },
			{ value: 'primary', count: 2 }
		]);
	});

	it('works for the single-valued access selector', () => {
		const some = [
			entry('a', { who_can_contact: 'anyone', audiences: ['students'] }),
			entry('b', { who_can_contact: 'referral', audiences: ['parents'] })
		];
		expect(facetCountsOf(some, select({ audiences: ['parents'] }), 'access')).toEqual([
			{ value: 'referral', count: 1 }
		]);
	});

	it('counts what a switch would leave, zero when nothing is left', () => {
		const some = [
			entry('free', { free: true, audiences: ['students'] }),
			entry('paid', { free: false, audiences: ['parents'] })
		];
		const selection = select({ audiences: ['parents'] });
		expect(booleanCountOf(some, selection, 'free')).toBe(0);
		expect(booleanCountOf(some, select({}), 'free')).toBe(1);
	});
});

describe('age bands', () => {
	const bands = (entries: ReturnType<typeof entry>[]) =>
		ageBandsOf(entries).map(({ from, to, count }) => [from, to, count]);

	it('cuts at every entry\'s own bounds, the last band open', () => {
		const entries = [
			entry('adults', { age_min: 18 }),
			entry('youth', { age_min: 16, age_max: 25 }),
			entry('elderly', { age_min: 65 }),
			entry('everyone', { age_min: 0 })
		];
		expect(bands(entries)).toEqual([
			[0, 15, 1],
			[16, 17, 2],
			[18, 25, 3],
			[26, 64, 2],
			[65, null, 3]
		]);
	});

	it('counts an entry of unknown age in every band', () => {
		const entries = [entry('adults', { age_min: 18 }), entry('unknown')];
		expect(bands(entries)).toEqual([
			[0, 17, 1],
			[18, null, 2]
		]);
	});

	it('keeps a band nothing covers, with a count of zero', () => {
		const entries = [entry('children', { age_max: 10 }), entry('adults', { age_min: 20 })];
		expect(bands(entries)).toEqual([
			[0, 10, 1],
			[11, 19, 0],
			[20, null, 1]
		]);
	});

	it('is a single band when the entries share their bounds, so nothing is worth picking', () => {
		const entries = [entry('a', { age_min: 0 }), entry('b', { age_min: 0 })];
		expect(ageBandsOf(entries)).toHaveLength(1);
	});

	it('any age of a band selects the same entries', () => {
		const entries = [
			entry('youth', { age_min: 16, age_max: 25 }),
			entry('adults', { age_min: 18 }),
			entry('children', { age_max: 15 })
		];
		for (const band of ageBandsOf(entries)) {
			const last = band.to ?? 120;
			expect(uids(filterByFacets(entries, select({ age: band.from })))).toEqual(
				uids(filterByFacets(entries, select({ age: last })))
			);
		}
	});

	it('ignores a bound past the age range', () => {
		const entries = [entry('a', { age_min: 0, age_max: 120 })];
		expect(ageBandsOf(entries)).toHaveLength(1);
	});
});
