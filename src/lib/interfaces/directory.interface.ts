export interface Directory {
	name: string;
	display_name: string;
	/** What the directory's page calls itself; null: use `display_name`. */
	title: string | null;
	presentation: string;
	slug: string;
	postal_codes: string[];
	department_default: boolean;
	commune_default: boolean;
	/** The facet selectors its list offers (see v2/directory.ts `FACET_SELECTOR_NAMES`); none until enabled. */
	facet_selectors: string[];
	inputField: {
		category: boolean | null;
		commune: boolean | null;
		department: boolean | null;
		facility: boolean | null;
		geocoder: boolean | null;
		organization: boolean | null;
		search: boolean | null;
		situation: boolean | null;
		tag: boolean | null;
	};
	setting: {
		sort_category_display: string;
		display_facility_organization: boolean | null;
		display_association: boolean;
		card_address: 'link' | 'address';
		list_navigation: boolean;
		card_name_and_label: boolean;
		type_slug: boolean;
		path: string;
	};
}
