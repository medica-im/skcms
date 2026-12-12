/** The CSS variable the phone menu drawer is placed from: where the app bar ends. */
export const APP_BAR_HEIGHT = '--app-bar-height';

/**
 * Keeps `--app-bar-height` on the document equal to the bottom edge of `bar`, as it grows or
 * shrinks. Returns the function that stops it.
 */
export function watchAppBarHeight(bar: HTMLElement, root: HTMLElement = document.documentElement): () => void {
	const publish = () => root.style.setProperty(APP_BAR_HEIGHT, `${Math.round(bar.getBoundingClientRect().bottom)}px`);
	const observer = new ResizeObserver(publish);
	observer.observe(bar);
	publish();
	return () => observer.disconnect();
}
