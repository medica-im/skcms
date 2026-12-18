/**
 * An entry's page carries the few entries it shows, never the directory: the organizations the
 * entry is a member of, the members of an organization, and the entry's own list row (its type's
 * acronym and its department, for the title). Another member's photo in the page is what search
 * engines showed as the photo of an entry with none of its own.
 */
import { describe, it, expect } from 'vitest';
import { entryNeighbours } from './entryNeighbours.ts';

const entry = (uid: string, entrySlug: string, memberships: string[] = []) =>
	({ uid, entrySlug, memberships }) as never;

const UNIPA = entry('unipa', 'unipa-syndicat');
const CPTS = entry('cpts', 'cpts-lyon');
const NAJAR = entry('najar', 'najar-ipa-95', ['unipa']);
const CHEVALIER = entry('chevalier', 'chevalier-ipa-45', ['unipa', 'cpts']);
const DIRECTORY = [UNIPA, CPTS, NAJAR, CHEVALIER];

describe('entryNeighbours', () => {
	it('gives a member the organizations it belongs to and its own row, no other member', () => {
		expect(
			entryNeighbours(DIRECTORY, { uid: 'najar', memberships: ['unipa'] } as never, 'najar-ipa-95')
		).toEqual({ memberships: [UNIPA], affiliates: [], listed: NAJAR });
	});

	it('gives an organization its members', () => {
		expect(
			entryNeighbours(DIRECTORY, { uid: 'unipa', memberships: null } as never, 'unipa-syndicat')
		).toEqual({ memberships: null, affiliates: [NAJAR, CHEVALIER], listed: UNIPA });
	});

	it('finds nothing in a directory that did not load', () => {
		expect(
			entryNeighbours(undefined, { uid: 'najar', memberships: ['unipa'] } as never, 'najar-ipa-95')
		).toEqual({ memberships: [], affiliates: [], listed: undefined });
	});
});
