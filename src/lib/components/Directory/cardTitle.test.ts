/**
 * What a card calls an entry. By default the label stands in for a name over 30
 * characters. A directory may ask for the label as the title whenever the entry has
 * one that differs from its name, with the full name under it: showing the same
 * text twice, or an empty label, adds nothing.
 */
import { describe, expect, it } from 'vitest';
import { cardTitle } from './cardTitle.ts';

const LONG = 'Cabinet infirmier Dupont, Durand et associés';

describe('cardTitle, by default', () => {
	it('is the name', () => {
		expect(cardTitle({ name: 'Jeanne Martin', label: 'J. Martin' }, false)).toEqual({
			title: 'Jeanne Martin'
		});
	});

	it('is the label for a name over 30 characters', () => {
		expect(cardTitle({ name: LONG, label: 'Cabinet Dupont' }, false)).toEqual({
			title: 'Cabinet Dupont'
		});
	});

	it('is the name of 30 characters, not the label', () => {
		const name = 'a'.repeat(30);
		expect(cardTitle({ name, label: 'court' }, false)).toEqual({ title: name });
	});

	it('is the long name when the entry has no label', () => {
		expect(cardTitle({ name: LONG, label: null }, false)).toEqual({ title: LONG });
	});
});

describe('cardTitle, with the full name under the label', () => {
	it('is the label, and the full name under it, when both exist and differ', () => {
		expect(cardTitle({ name: LONG, label: 'Cabinet Dupont' }, true)).toEqual({
			title: 'Cabinet Dupont',
			fullName: LONG
		});
	});

	it('does that for a short name too', () => {
		expect(cardTitle({ name: 'Jeanne Martin', label: 'J. Martin' }, true)).toEqual({
			title: 'J. Martin',
			fullName: 'Jeanne Martin'
		});
	});

	it('is the name alone when the label is the same', () => {
		expect(cardTitle({ name: 'Jeanne Martin', label: 'Jeanne Martin' }, true)).toEqual({
			title: 'Jeanne Martin'
		});
	});

	it.each([null, undefined, '', '  '])('is the name alone when the label is %j', (label) => {
		expect(cardTitle({ name: 'Jeanne Martin', label }, true)).toEqual({ title: 'Jeanne Martin' });
	});
});
