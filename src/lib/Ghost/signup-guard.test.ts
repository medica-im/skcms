/**
 * Two checks that need no network, made before the proof of work is looked at.
 *
 * Gmail ignores the dots of an address, so a bot can aim any number of
 * different-looking addresses at one real inbox: the subscription-bombing
 * pattern seen on the newsletter form (`o.dw.4.ut.bric.eje.s.se@gmail.com`).
 * The threshold comes from the form's own history: the addresses that looked
 * like that had 4 dots or more, and a real person's rarely do.
 */
import { describe, expect, it } from 'vitest';
import { isDottedGmail, isHoneypotFilled } from './signup-guard';

const form = (fields: Record<string, string>) => {
	const data = new FormData();
	for (const [name, value] of Object.entries(fields)) data.set(name, value);
	return data;
};

describe('the honeypot', () => {
	it('is empty for a person, who never sees the field', () => {
		expect(isHoneypotFilled(form({ email: 'a@example.org' }))).toBe(false);
		expect(isHoneypotFilled(form({ email: 'a@example.org', website: '' }))).toBe(false);
	});

	it('is filled by a bot that completes every field', () => {
		expect(isHoneypotFilled(form({ email: 'a@example.org', website: 'https://spam.example' }))).toBe(true);
	});

	it('is not fooled by blanks', () => {
		expect(isHoneypotFilled(form({ website: '   ' }))).toBe(false);
	});
});

describe('a Gmail address that is mostly dots', () => {
	it.each([
		'o.dw.4.ut.bric.eje.s.se@gmail.com',
		'a.b.c.d.e@gmail.com',
		'a.b.c.d.e@googlemail.com',
		'A.B.C.D.E@GMAIL.COM'
	])('%s is suspect', (email) => {
		expect(isDottedGmail(email)).toBe(true);
	});

	it.each([
		'jean.martin@gmail.com',
		'jean.pierre.martin@gmail.com',
		'jean.pierre.martin.lyon@gmail.com',
		'jeanmartin@gmail.com'
	])('%s is a person', (email) => {
		expect(isDottedGmail(email)).toBe(false);
	});

	it('is a Gmail rule only: other providers treat dots as part of the name', () => {
		expect(isDottedGmail('a.b.c.d.e@example.org')).toBe(false);
	});

	it('counts dots in the name, not after the plus sign of a tag', () => {
		expect(isDottedGmail('jean+a.b.c.d.e@gmail.com')).toBe(false);
	});

	it('is not an error for something that is not an address', () => {
		expect(isDottedGmail('')).toBe(false);
		expect(isDottedGmail('no-at-sign')).toBe(false);
	});
});
