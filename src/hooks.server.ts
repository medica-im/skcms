import { paraglideMiddleware } from '$prgld/server';
import { sequence, type Handle, type HandleServerError } from '@sveltejs/kit/hooks';
import { handle as handleAuth } from '#lib/auth.ts';
import { DEBUG_MODE, SITE_THEME } from '$app/env/private';

export { handleApiFetch as handleFetch } from '#lib/utils/apiFetch.ts';

export const handleError: HandleServerError = async ({ error }) => {
	console.error('[SSR Error]', (error as Error).message, (error as Error).stack);
	if (DEBUG_MODE === 'true') {
		return {
			message: (error as Error).message,
			stack: (error as Error).stack
		};
	}
	return { message: 'Une erreur inattendue est survenue.' };
};

/**
 * Vite's dev server always sees plain HTTP from nginx, which terminates TLS
 * in front of it — nothing tells SvelteKit the original request was HTTPS.
 * event.url then disagrees with PUBLIC_ORIGIN (which is https://), and
 * anything that compares the two breaks: Auth.js's PKCE cookie is encrypted
 * with a salt derived from the cookie name, which itself depends on whether
 * Auth.js believes the request is secure — a mismatch between the /signin
 * request and the callback request makes decryption fail even though the
 * cookie arrives intact (InvalidCheck: value could not be parsed). The same
 * mismatch also broke SSR fetches back to PUBLIC_ORIGIN, simulating a CORS
 * failure server-side.
 *
 * Only rewrites when x-forwarded-proto disagrees with what event.url already
 * has, so this is a no-op both in production behind a proxy configured the
 * same way and when running without one (e.g. `vite preview`).
 */
const trustForwardedProto: Handle = async ({ event, resolve }) => {
	const proto = event.request.headers.get('x-forwarded-proto');
	if (proto && event.url.protocol !== `${proto}:`) {
		const url = new URL(event.url);
		url.protocol = proto;
		// Readonly in SvelteKit 3's types, though still a plain property.
		(event as { request: Request }).request = new Request(url, event.request);
		// event.url is its own property, derived when SvelteKit built the event
		// — replacing event.request above does *not* update it. It is what the
		// enhanced fetch compares a target URL against to decide same-origin, so
		// leaving it on http:// while PUBLIC_ORIGIN is https:// makes every SSR
		// fetch back to our own API look cross-origin and fail with a CORS
		// error that never left the process (curl against the same URL returns
		// the right Access-Control-Allow-Origin, which is what makes this so
		// confusing to diagnose).
		try {
			Object.defineProperty(event, 'url', { value: url, configurable: true });
		} catch {
			// Older SvelteKit versions expose url as a non-configurable getter.
			// Nothing to do but let the request through: the mismatch only
			// affects absolute same-origin fetches, which the callers can avoid
			// by using a root-relative path instead.
		}
	}
	return resolve(event);
};

const handleDebug: Handle = async ({ event, resolve }) => {
	if (DEBUG_MODE === 'true') {
		console.log(`[DEBUG] Requête reçue : ${event.request.method} ${event.url.pathname}`);
		// Log des headers ou du payload si nécessaire
	}
	return await resolve(event);
};

/**
 * The theme a visitor gets before they have chosen one.
 *
 * Per site, because a directory embedded in someone else's website has to look
 * like that website rather than like the default. `wintry` where nothing is
 * set, which is every site that was here before and is what they all served.
 *
 * Only the default: the cookie still wins, so the theme switcher keeps working
 * everywhere and a visitor's choice survives.
 *
 * Read at runtime from the deploy host's env rather than baked in at build
 * time, so one image can serve a site whose theme changes without a rebuild.
 * Not a PUBLIC_ variable: it is only ever read here, on the server, and the
 * value reaches the browser as the rendered data-theme attribute.
 */
const DEFAULT_THEME = SITE_THEME || 'wintry';

const cookie: Handle = async ({ event, resolve }) => {
	let theme = '';
	const cookieTheme = event.cookies.get('theme');
	if (cookieTheme) {
		theme = cookieTheme;
	} else {
		event.cookies.set('theme', DEFAULT_THEME, { path: '/' });
		theme = DEFAULT_THEME;
	}
	// Published for the loads, because the browser cannot read it: the cookie
	// above is HttpOnly, so the theme switcher had no way of knowing what the
	// page was actually rendered with. It defaulted to a hardcoded 'wintry'
	// instead, and said so in the dropdown while the page wore the site's own
	// palette. See lib/theme/initialTheme.ts.
	event.locals.theme = theme;
	return await resolve(event, {
		transformPageChunk: ({ html }) => html.replace('data-theme=""', `data-theme="${theme}"`)
	});
};

const paraglideHandle: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ request: localizedRequest, locale }) => {
		(event as { request: Request }).request = localizedRequest;
		return resolve(event, {
			transformPageChunk: ({ html }) => {
				return html.replace('%lang%', locale);
			}
		});
	});

export const handle = sequence(
	trustForwardedProto,
	handleDebug,
	handleAuth,
	paraglideHandle,
	cookie
);
