/** A directory as the "Annuaires" page shows it (GET /api/v2/directories). */
export interface DirectorySettings {
	uid: string;
	name: string;
	display_name: string | null;
	/** What the directory's page calls itself; null: the page uses `display_name`. */
	title: string | null;
	/** The organization's entry (OWNED_BY); null when the directory has none. */
	owner: { uid: string; label: string | null } | null;
	/** Whether the owner shows in the directory's lists. */
	list_owner_entry: boolean;
	/** The categories offered at entry creation; empty: every one. */
	effector_types: { uid: string; label: string | null }[];
	/** The site's own directory: always public, so it takes no minimum role. */
	main: boolean;
	/** The least role that may list it when reached as a sibling (?directory=). */
	minimum_role: MinimumRole;
	/** Who sees « À corriger sur cette fiche » on its entries; off until a superuser turns it on. */
	quality_box: QualityBox;
	/** What a card shows of an entry's place: a link to its facility, or its full address. */
	card_address: CardAddress;
	/** The OSM and Google Maps buttons on the full address of a card. */
	list_navigation: boolean;
	/** A card shows an entry's name and its label together, when both exist and differ. */
	card_name_and_label: boolean;
	/** The facet selectors its list offers; none until someone enables them. */
	facet_selectors: FacetSelectorName[];
}

/** The selectors over who an entry is for and who may contact it, by the backend's names. */
export const FACET_SELECTOR_NAMES = [
	'age',
	'access',
	'care_levels',
	'audiences',
	'free',
	'anonymous'
] as const;
export type FacetSelectorName = (typeof FACET_SELECTOR_NAMES)[number];

export type CardAddress = 'link' | 'address';

export type MinimumRole = 'anonymous' | 'staff' | 'administrator' | 'superuser';

/** Off, superusers only, administrators and up, or the entry's owner or creator and up. */
export type QualityBox = 'off' | 'superuser' | 'administrator' | 'owner';
