/**
 * A message is the sender's text, and the sender may be hostile: it can hold a
 * link to a phishing page, a host written to look like another, characters that
 * reverse the text around them. So a link is never an anchor. It is shown as
 * what it is, in monospace, with its real host beside it when that host is not
 * plain ASCII, and flagged when a list of known phishing hosts held it.
 */
import { describe, expect, it } from 'vitest';
import { neutralize, type Segment } from './neutralize';
import type { StoredLink } from './types';

const links = (segments: Segment[]) => segments.filter((s) => s.type === 'link');
const joined = (segments: Segment[]) => segments.map((s) => s.text).join('');

describe('a message without a link', () => {
	it('is one piece of text', () => {
		expect(neutralize('Bonjour,\nune question.')).toEqual([
			{ type: 'text', text: 'Bonjour,\nune question.' }
		]);
	});

	it('is empty when there is nothing', () => {
		expect(neutralize('')).toEqual([]);
	});
});

describe('a link in the text', () => {
	it('is set apart from the text around it, and the text is kept whole', () => {
		const body = 'Voir https://exemple.org/page?a=1 merci';

		const segments = neutralize(body);

		expect(segments.map((s) => s.type)).toEqual(['text', 'link', 'text']);
		expect(links(segments)[0]).toMatchObject({ text: 'https://exemple.org/page?a=1', hostAscii: 'exemple.org' });
		expect(joined(segments)).toBe(body);
	});

	it('leaves the punctuation after it out of the link', () => {
		const [, link, after] = neutralize('Voir https://exemple.org/page.');

		expect(link.text).toBe('https://exemple.org/page');
		expect(after.text).toBe('.');
	});

	it('is flagged when the backend found its host on a phishing list', () => {
		const stored: StoredLink[] = [
			{ url: 'https://evil.example/x', host: 'evil.example', host_ascii: 'evil.example', flagged: true },
			{ url: 'https://ok.example', host: 'ok.example', host_ascii: 'ok.example', flagged: false }
		];

		const found = links(neutralize('https://evil.example/x et https://ok.example', stored));

		expect(found.map((l) => l.type === 'link' && l.flagged)).toEqual([true, false]);
	});

	it('shows the real host of an international name, which can pass for another', () => {
		const [link] = links(neutralize('https://pаypal.com/login'));

		expect(link).toMatchObject({ international: true, hostAscii: 'xn--pypal-4ve.com' });
	});

	it('has no such warning for an ordinary host', () => {
		const [link] = links(neutralize('https://exemple.org'));

		expect(link).toMatchObject({ international: false });
	});
});

describe('what is never a link', () => {
	it.each([
		'javascript:alert(1)',
		'data:text/html;base64,PHNjcmlwdD4=',
		'mailto:a@b.fr',
		'ftp://exemple.org/x',
		'https://',
		'exemple.org/sans-schema'
	])('%s stays plain text', (text) => {
		expect(neutralize(`voir ${text} merci`)).toEqual([{ type: 'text', text: `voir ${text} merci` }]);
	});
});

describe('direction controls', () => {
	it('are removed: they can make a link read as another', () => {
		const text = joined(neutralize('abc‮def⁦ghi‏'));

		expect(text).toBe('abcdefghi');
	});
});
