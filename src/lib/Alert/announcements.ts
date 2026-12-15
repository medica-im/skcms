import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';

/** A dated banner a site shows its visitors, who can close it. */
export type Announcement = {
	/** Closing is kept under this id: version it, so the next edition shows again. */
	id: string;
	title: string;
	message: string;
	/** Hidden from this instant on. */
	until: Date;
	/** Hidden before this instant. */
	from?: Date;
	href?: string;
	/** The label of the link to `href`. */
	action?: string;
	icon?: IconDefinition;
};

export const currentAnnouncements = (
	items: Announcement[],
	now: Date,
	dismissed: string[]
): Announcement[] =>
	items.filter(
		({ id, from, until }) =>
			(!from || from <= now) && now < until && !dismissed.includes(id)
	);
