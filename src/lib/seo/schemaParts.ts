/** The small pieces every JSON-LD builder is made of. */

export type Json = Record<string, unknown>;

/** Where the site lives: its public origin, and the base path it is served under ('' at the root). */
export interface Site {
	origin: string;
	base: string;
}

/** Without what is absent: no undefined, no null, no empty text and no empty list. */
export const compact = (value: Json): Json =>
	Object.fromEntries(
		Object.entries(value).filter(
			([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)
		)
	);

/** One value stays a value, several become a list, none is nothing. */
export const oneOrMany = <T>(values: T[]): T | T[] | undefined =>
	values.length > 1 ? values : values[0];

/** What the backend lets an anonymous viewer see; an administrator's payload holds more. */
export const publicItems = <T extends { roles?: string[] }>(items: T[] | null | undefined): T[] =>
	(items ?? []).filter((item) => item.roles?.includes('anonymous'));

export const pageUrl = ({ origin, base }: Site, path: string) => `${origin}${base}${path}`;
