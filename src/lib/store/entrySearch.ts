import { normalize } from '#lib/helpers/stringHelpers.ts';
import type { Entry } from './directoryStoreInterface.ts';

/**
 * What a person types to find an entry by what it is called: its name, its short
 * label and, when the feed carries it, the name the company register holds.
 * The type, the place and the facility are not searched: each has its own selector.
 */
type Named = Pick<Entry, 'name' | 'label' | 'legal_name'>;

const words = (text: string) => normalize(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Every word of the term appears in one of the entry's names, in any order. */
export function matchesTerm(entry: Named, term: string): boolean {
	const wanted = words(term);
	if (!wanted.length) return true;
	const names = [entry.name, entry.label, entry.legal_name].filter(Boolean) as string[];
	const haystack = names.map((n) => words(n).join(' ')).join('\n');
	return wanted.every((word) => haystack.includes(word));
}
