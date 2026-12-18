/**
 * Search engines pair a picture with the text that describes it. A photo is named after its
 * person; the placeholder shown when an entry has no photo names nobody, or every entry
 * without a photo would be described as having that same picture.
 */
import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import * as m from '$msgs';
import Avatar from './Avatar.svelte';

const photo = {
	raw: '/media/profile_images/chevalier.jpg',
	lg: '/media/profile_images/chevalier.jpg.512x512.jpg',
	sm: '/media/profile_images/chevalier.jpg.256x256.jpg'
};

const alt = () => document.querySelector('img')!.getAttribute('alt');

describe('Avatar', () => {
	it('names the person a photo shows', async () => {
		await render(Avatar, {
			props: { avatar: photo as never, name: 'CHEVALIER Paméla', size: 'lg' }
		});
		expect(alt()).toBe(`${m.ADDRESSBOOK_A11Y_PROFILE_PIC_OF()} CHEVALIER Paméla`);
	});

	it('describes the placeholder as decorative, naming nobody', async () => {
		await render(Avatar, {
			props: { avatar: {} as never, name: 'Najar Elisabeth', size: 'sm' }
		});
		expect(alt()).toBe('');
	});
});
