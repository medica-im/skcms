import { describe, expect, it } from 'vitest';
import { cardDisplayOf } from './cardDisplay.ts';

describe('cardDisplayOf', () => {
	it('keeps what a directory chose', () => {
		expect(
			cardDisplayOf({ card_address: 'address', list_navigation: true, card_name_and_label: true })
		).toEqual({
			card_address: 'address',
			list_navigation: true,
			card_name_and_label: true
		});
	});

	it('shows a link without map buttons, and the label of a long name only, for a directory that has no setting', () => {
		const defaults = { card_address: 'link', list_navigation: false, card_name_and_label: false };
		expect(cardDisplayOf(null)).toEqual(defaults);
		expect(cardDisplayOf(undefined)).toEqual(defaults);
	});

	it('does not take an unknown value for the address', () => {
		expect(cardDisplayOf({ card_address: 'other', list_navigation: undefined })).toEqual({
			card_address: 'link',
			list_navigation: false,
			card_name_and_label: false
		});
	});
});
