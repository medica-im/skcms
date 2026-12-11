import type { StoredLink } from './types';

export type Segment =
	| { type: 'text'; text: string }
	| {
			type: 'link';
			/** The link as written: shown, never followed. */
			text: string;
			/** Its host as the browser reads it: an international name in its xn-- form. */
			hostAscii: string;
			/** The host is not plain ASCII, so it may be passing for another. */
			international: boolean;
			/** On a phishing or malware list when the message arrived. */
			flagged: boolean;
	  };

// Bidi embeddings, overrides, isolates and direction marks: invisible, and able to make a link read as another.
const DIRECTION_CONTROLS = /[‪-‮⁦-⁩‎‏؜]/g;
const URL_IN_TEXT = /\bhttps?:\/\/[^\s<>"'()[\]]+/gi;
const TRAILING = /[.,;:!?]+$/;

const hostOf = (url: string): { written: string; ascii: string } | null => {
	try {
		const parsed = new URL(url);
		if (!parsed.hostname) return null;
		const written = url.slice(url.indexOf('//') + 2).split(/[/?#]/)[0].replace(/^[^@]*@/, '').replace(/:\d+$/, '');
		return { written, ascii: parsed.hostname };
	} catch {
		return null;
	}
};

/** The message as pieces to show: its text, and each link set apart and never an anchor. */
export function neutralize(body: string, stored: StoredLink[] = []): Segment[] {
	const text = body.replace(DIRECTION_CONTROLS, '');
	const flagged = new Set(stored.filter((l) => l.flagged).map((l) => l.url));
	const segments: Segment[] = [];
	let from = 0;
	const push = (piece: string) => {
		if (!piece) return;
		const last = segments.at(-1);
		if (last?.type === 'text') last.text += piece;
		else segments.push({ type: 'text', text: piece });
	};

	for (const match of text.matchAll(URL_IN_TEXT)) {
		const url = match[0].replace(TRAILING, '');
		const host = hostOf(url);
		const start = match.index ?? 0;
		push(text.slice(from, start));
		if (host) {
			segments.push({
				type: 'link',
				text: url,
				hostAscii: host.ascii,
				international: host.written.toLowerCase() !== host.ascii,
				flagged: flagged.has(url)
			});
			from = start + url.length;
		} else {
			from = start;
		}
	}
	push(text.slice(from));
	return segments;
}
