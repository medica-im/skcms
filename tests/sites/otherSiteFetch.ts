/**
 * Is this console error a fetch of another site's resource that failed?
 *
 * MapLibre logs `AJAXError: Failed to fetch (0): <url>` when a map tile is not given (OpenStreetMap
 * refuses or throttles, or the network moves under the browser). The message is logged by our own
 * bundle, so the origin of the logging script cannot tell it from our own failures: the address in
 * the message does. A failed request to the page's own origin stays an error.
 */
export function isOtherSiteFetchFailure(text: string, pageUrl: string): boolean {
	const address = /AJAXError:[^\n]*?(https?:\/\/[^\s)]+)/.exec(text)?.[1];
	if (!address) return false;
	try {
		return new URL(address).origin !== new URL(pageUrl).origin;
	} catch {
		return false;
	}
}
