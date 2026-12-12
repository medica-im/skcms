import { MediaQuery } from 'svelte/reactivity';

/** md and up, as Tailwind reads it: a list with the open message below it, not a screen at a time. */
export const wide = new MediaQuery('min-width: 768px', false);
