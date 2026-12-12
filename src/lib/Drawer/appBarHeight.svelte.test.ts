/**
 * Where the app bar ends, published for the phone menu.
 *
 * The menu drawer opens under the app bar: the bar stays visible, so its hamburger can close the
 * drawer again. The bar's height is not fixed (a title on two lines, a demo banner), so the
 * drawer is placed from a CSS variable kept equal to the bar's bottom edge, and following it as
 * the bar grows or shrinks. A drawer placed at a guessed height hid its first rows, the
 * « Accueil » tile among them.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { APP_BAR_HEIGHT, watchAppBarHeight } from './appBarHeight';

const bar = (height: number) => {
	const element = document.createElement('header');
	element.style.cssText = `position: fixed; top: 0; left: 0; right: 0; height: ${height}px`;
	document.body.append(element);
	return element;
};

const published = () => document.documentElement.style.getPropertyValue(APP_BAR_HEIGHT);
const frame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

afterEach(() => {
	document.body.replaceChildren();
	document.documentElement.style.removeProperty(APP_BAR_HEIGHT);
});

describe('watchAppBarHeight', () => {
	it('publishes where the bar ends', async () => {
		const stop = watchAppBarHeight(bar(56));
		await frame();

		expect(published()).toBe('56px');
		stop();
	});

	it('follows the bar when it grows', async () => {
		const element = bar(56);
		const stop = watchAppBarHeight(element);
		await frame();

		element.style.height = '96px';
		await frame();

		expect(published()).toBe('96px');
		stop();
	});

	it('stops following once stopped', async () => {
		const element = bar(56);
		const stop = watchAppBarHeight(element);
		await frame();
		stop();

		element.style.height = '96px';
		await frame();

		expect(published()).toBe('56px');
	});
});
