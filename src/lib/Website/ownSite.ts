const bare = (host: string) => host.toLowerCase().replace(/^www\./, '');

/** Whether `url` is the site served at `currentHost`: same host, "www." and scheme aside. */
export function isOwnSite(url: string, currentHost: string): boolean {
	try {
		return bare(new URL(url).hostname) === bare(currentHost);
	} catch {
		return false;
	}
}
