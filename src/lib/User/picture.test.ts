/**
 * Which picture to show for a user: the one they uploaded, else their Google photo,
 * else none (an icon). The Google photo has a single size, so both are that address.
 */
import { describe, expect, it } from 'vitest';
import { pictureOf } from './picture';

const uploaded = { sm: '/media/u-a.256.jpg', lg: '/media/u-a.512.jpg' };

describe('the picture to show', () => {
	it('is the uploaded one when there is one, even with a Google photo', () => {
		expect(pictureOf(uploaded, 'https://g/me.jpg')).toEqual({ ...uploaded, source: 'uploaded' });
	});

	it('is the Google photo, at both sizes, when nothing was uploaded', () => {
		expect(pictureOf(null, 'https://g/me.jpg')).toEqual({
			sm: 'https://g/me.jpg',
			lg: 'https://g/me.jpg',
			source: 'google'
		});
	});

	it('is none when there is neither', () => {
		expect(pictureOf(null, null)).toBeNull();
		expect(pictureOf(undefined, undefined)).toBeNull();
		expect(pictureOf(null, '')).toBeNull();
	});

	it('ignores an uploaded picture that has no address', () => {
		expect(pictureOf({ sm: '', lg: '' }, null)).toBeNull();
	});
});
