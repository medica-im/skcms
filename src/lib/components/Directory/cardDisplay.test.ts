import { describe, expect, it } from 'vitest';
import { cardDisplayOf } from './cardDisplay.ts';

describe('cardDisplayOf', () => {
	it('keeps what a directory chose', () => {
		expect(cardDisplayOf({ card_address: 'address', list_navigation: true })).toEqual({
			card_address: 'address',
			list_navigation: true
		});
	});

	it('shows a link without map buttons for a directory that has no setting', () => {
		expect(cardDisplayOf(null)).toEqual({ card_address: 'link', list_navigation: false });
		expect(cardDisplayOf(undefined)).toEqual({ card_address: 'link', list_navigation: false });
	});

	it('does not take an unknown value for the address', () => {
		expect(cardDisplayOf({ card_address: 'other', list_navigation: undefined })).toEqual({
			card_address: 'link',
			list_navigation: false
		});
	});
});
