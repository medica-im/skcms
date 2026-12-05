/**
 * The free-text box finds an entry by what people call it. Type, place, facility,
 * concern and audience have their own selectors; the box does not repeat them.
 */
import { describe, it, expect } from 'vitest';
import { matchesTerm } from './entrySearch.ts';
import { makeEntry } from './directoryStore.fixtures.ts';
import type { Entry } from './directoryStoreInterface.ts';

const entry = (name: string, rest: Partial<Entry> & { legal_name?: string | null } = {}): Entry =>
	({ ...makeEntry({ name }), ...rest }) as Entry;

describe('an empty term', () => {
	it('matches everything, blanks included', () => {
		expect(matchesTerm(entry('Alice Martin'), '')).toBe(true);
		expect(matchesTerm(entry('Alice Martin'), '   ')).toBe(true);
	});
});

describe('the name', () => {
	it('is matched without case or accents', () => {
		expect(matchesTerm(entry('Élodie Barre'), 'ELODIE')).toBe(true);
	});

	it('is matched anywhere in it, not only at the start', () => {
		expect(matchesTerm(entry('Farid Benali'), 'nali')).toBe(true);
	});

	it('is not matched by a word it does not hold', () => {
		expect(matchesTerm(entry('Alice Martin'), 'bruno')).toBe(false);
	});
});

describe('the label', () => {
	it('finds an entry by its short name when the full name does not hold it', () => {
		const ctsa = entry('Centre de traitement du stress et de l’anxiété', { label: 'CTSA' });
		expect(matchesTerm(ctsa, 'ctsa')).toBe(true);
	});

	it('tolerates an entry without a label', () => {
		expect(matchesTerm(entry('Alice Martin', { label: null as unknown as string }), 'alice')).toBe(
			true
		);
	});
});

describe('the legal name', () => {
	const planning = entry('Planning familial 69', {
		label: 'Planning familial',
		legal_name: 'MOUVEM FRANCAIS PLANNING FAMILIAL.AD 69.'
	});

	it('finds an entry by what the register calls it', () => {
		expect(matchesTerm(planning, 'mouvement')).toBe(false);
		expect(matchesTerm(planning, 'mouvem francais')).toBe(true);
	});

	it('is optional: the list feed may not carry it, or carry null', () => {
		expect(matchesTerm(entry('Alice Martin'), 'register')).toBe(false);
		expect(matchesTerm(entry('Alice Martin', { legal_name: null }), 'register')).toBe(false);
	});
});

describe('several words', () => {
	const clinic = entry('Clinique psychiatrique PsyPro Lyon', { label: 'PsyPro' });

	it('all must be found, in any order', () => {
		expect(matchesTerm(clinic, 'psy lyon')).toBe(true);
		expect(matchesTerm(clinic, 'lyon psy')).toBe(true);
	});

	it('are not found when one is missing', () => {
		expect(matchesTerm(clinic, 'psy marseille')).toBe(false);
	});

	it('may come from different names of the same entry', () => {
		const planning = entry('Planning familial 69', { legal_name: 'MOUVEM FRANCAIS PLANNING' });
		expect(matchesTerm(planning, 'familial francais')).toBe(true);
	});

	it('do not run across the end of one name into the start of the next', () => {
		const ab = entry('alpha', { label: 'beta' });
		expect(matchesTerm(ab, 'phabe')).toBe(false);
	});
});

describe('punctuation', () => {
	it('does not stand between a person and the entry', () => {
		const nightline = entry('Night-line', { label: 'Nightline' });
		expect(matchesTerm(nightline, 'night line')).toBe(true);
		expect(matchesTerm(entry('Planning familial.AD 69.'), 'familial ad')).toBe(true);
	});

	it('is not a word of its own', () => {
		expect(matchesTerm(entry('Alice Martin'), 'alice - martin')).toBe(true);
	});
});

describe('what the selectors already cover', () => {
	it('is not matched: the commune, the facility and the type are chosen, not typed', () => {
		const alice = entry('Alice Martin');
		expect(matchesTerm(alice, 'gadagne')).toBe(false);
		expect(matchesTerm(alice, 'maison de sante')).toBe(false);
		expect(matchesTerm(alice, 'infirmier')).toBe(false);
	});
});
