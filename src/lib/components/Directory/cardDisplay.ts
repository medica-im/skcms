import { getContext, setContext } from 'svelte';
import { page } from '$app/state';

/** How a card in a directory's list shows the entry's place (GET /api/v2/directory, `setting`). */
export interface CardDisplay {
	card_address: 'link' | 'address';
	/** The OSM and Google Maps buttons, on the full address only. */
	list_navigation: boolean;
	/** The entry's name and its label together, when both exist and differ. */
	card_name_and_label: boolean;
}

export const CARD_DISPLAY = Symbol('cardDisplay');

/**
 * Hands the cards below the setting of the directory they list. The site's own
 * directory needs none: its setting is what the layout loaded, which a card
 * reads when nothing is provided. A sibling directory's page provides its own.
 */
export function provideCardDisplay(display: () => CardDisplay | undefined) {
	setContext(CARD_DISPLAY, display);
}

/** A directory with no setting row shows a link: the same default as the backend's `Setting`. */
export function cardDisplayOf(
	setting:
		| { card_address?: string; list_navigation?: boolean; card_name_and_label?: boolean }
		| null
		| undefined
): CardDisplay {
	return {
		card_address: setting?.card_address === 'address' ? 'address' : 'link',
		list_navigation: !!setting?.list_navigation,
		card_name_and_label: !!setting?.card_name_and_label
	};
}

const ofTheSite = (): CardDisplay => cardDisplayOf(page.data?.directory?.setting);

/** A getter, so a card follows the setting if it changes. Call it while the card initializes. */
export function useCardDisplay(): () => CardDisplay {
	const provided = getContext<(() => CardDisplay | undefined) | undefined>(CARD_DISPLAY);
	return () => provided?.() ?? ofTheSite();
}
