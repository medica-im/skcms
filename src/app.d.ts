// See https://kit.svelte.dev/docs/types#app
// for information about these interfaces
// and what to do when importing types

declare global {
	namespace App {
		interface Error {
			// Extra fields passed to `error(status, { ... })` and read in +error.svelte
			type?: string;
			code?: number;
			email?: string;
		}
		interface Locals {
			/**
			 * The theme this response was rendered with — the `theme` cookie,
			 * or SITE_THEME where the visitor has never chosen one. Set in
			 * hooks.server.ts and passed to the client in +layout.server.ts,
			 * because the cookie itself is HttpOnly.
			 */
			theme?: string;
		}
		interface PageData {
			/** The site's sharing card, from the root layout. */
			openGraph?: import('#lib/interfaces/openGraph.interface.ts').OpenGraph;
			/** A page's own sharing values, laid over the site's card (mergeCard). */
			card?: import('#lib/components/OpenGraph/mergeCard.ts').PageCard;
		}
		interface PageState {
			selected?: unknown;
			editing?: unknown;
			deleting?: unknown;
			facilityCreate?: unknown;
			/** The Messagerie's « Écrire un message » dialog is open: the back button closes it. */
			composing?: boolean;
			/** On a phone, a message is open full screen: the back button returns to the list. */
			reading?: boolean;
			/** The answer to the open message is being written: the back button closes it. */
			replying?: boolean;
			/** On a phone, the Messagerie's folders drawer is open: the back button closes it. */
			folders?: boolean;
		}
		interface Platform {}
	}
	interface Window {
		PointerEvent: any;
		TouchEvent: any;
	}
}

declare module '@fortawesome/free-solid-svg-icons/index.es' {
	export * from '@fortawesome/free-solid-svg-icons';
}
declare module '@fortawesome/free-regular-svg-icons/index.es' {
	export * from '@fortawesome/free-regular-svg-icons';
}
declare module '@fortawesome/free-brands-svg-icons/index.es' {
	export * from '@fortawesome/free-brands-svg-icons';
}

export {};
