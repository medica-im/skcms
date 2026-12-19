/**
 * A page listing many people holds many names and many photos side by side, and an image search
 * pairs a photo with whichever name is near it. A person's own entry page is the one place
 * their photo is indexed, with only their name around it; the lists tell crawlers to leave
 * their images alone.
 */
import { describe, it, expect } from 'vitest';
import { render } from 'svelte/server';
import NoImageIndex from './NoImageIndex.svelte';

describe('NoImageIndex', () => {
	it('asks search engines not to index the page\'s images', () => {
		const { head } = render(NoImageIndex);
		expect(head).toContain('<meta name="robots" content="noimageindex"');
	});
});
