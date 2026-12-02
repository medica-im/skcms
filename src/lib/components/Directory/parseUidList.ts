/**
 * The uids a filter keeps in the URL, as a JSON array (`?types=["uid"]`).
 * Anyone can type or mangle a URL, and the selectors read it while the server
 * renders the page: a value that does not parse means no filter, never a 500.
 */
export function parseUidList(param: string | null): string[] {
	if (!param) return [];
	try {
		const parsed: unknown = JSON.parse(param);
		return Array.isArray(parsed) ? parsed.filter((uid): uid is string => typeof uid === 'string') : [];
	} catch {
		return [];
	}
}
