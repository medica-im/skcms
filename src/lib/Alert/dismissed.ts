/** The alerts a visitor has closed: a cookie, so the server renders only the others. */
export const DISMISSED_COOKIE = 'dismissed-alerts';

const ONE_YEAR = 365 * 24 * 60 * 60;

export const parseDismissed = (value: string | undefined): string[] =>
	(value ?? '')
		.split(',')
		.map((id) => id.trim())
		.filter(Boolean);

const SNOOZED_PREFIX = 'dismissed-alert-';

/** The cookie that keeps `id` closed for `seconds`: the browser drops it when the time is up. */
export const snoozedCookie = (id: string, seconds: number, secure: boolean): string =>
	`${SNOOZED_PREFIX}${id}=1; Path=/; Max-Age=${seconds}; SameSite=Lax${secure ? '; Secure' : ''}`;

/** The ids of the alerts still snoozed, among the cookies of a request. */
export const snoozedIds = (cookies: { name: string }[]): string[] =>
	cookies
		.filter(({ name }) => name.startsWith(SNOOZED_PREFIX))
		.map(({ name }) => name.slice(SNOOZED_PREFIX.length));

/** The cookie that adds `id` to the alerts already closed. */
export function dismissedCookie(closed: string[], id: string, secure: boolean): string {
	const ids = closed.includes(id) ? closed : [...closed, id];
	return `${DISMISSED_COOKIE}=${ids.join(',')}; Path=/; Max-Age=${ONE_YEAR}; SameSite=Lax${secure ? '; Secure' : ''}`;
}
