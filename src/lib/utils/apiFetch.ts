import type { HandleFetch } from '@sveltejs/kit/hooks';

const BACKEND_PATH = /^\/api\/v[12]\//;

/**
 * A load's same-origin fetch of the backend sent to the network, where nginx passes it on, rather
 * than answered by SvelteKit, which has no route for it. The visitor's cookie goes with it as
 * SvelteKit's own same-origin fetch would send it.
 */
export const handleApiFetch: HandleFetch = ({ event, request, fetch }) => {
	const url = new URL(request.url);
	if (url.origin !== event.url.origin || !BACKEND_PATH.test(url.pathname)) return fetch(request);

	const cookie = event.request.headers.get('cookie');
	if (cookie && request.credentials !== 'omit' && !request.headers.has('cookie')) {
		request.headers.set('cookie', cookie);
	}
	return globalThis.fetch(request);
};
