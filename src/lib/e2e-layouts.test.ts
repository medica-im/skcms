import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

/**
 * The three shapes a directory is served in, and what a worker site must be
 * given to be one of them.
 *
 * Two independent facts decide where the directory page is: the base path the
 * site is served under (deployment: unipa.fr proxies /annuaire to the app) and
 * the directory's own path (data: Setting.path). A third decides what else the
 * site renders: the skvar branch of the tenant it stands for. A scenario that
 * runs on one shape only proves the others nothing, so the suite runs on each.
 */
const script = resolve(dirname(fileURLToPath(import.meta.url)), '../../scripts/e2e-workers.sh');

const layout = (name: string): Record<string, string> =>
	Object.fromEntries(
		execFileSync(script, ['layout', name], { encoding: 'utf8' })
			.trim()
			.split('\n')
			.map((line) => line.split('=') as [string, string])
	);

describe('e2e-workers.sh layout', () => {
	it('route: the directory is a page of its own behind a welcome page, like santelyon3.fr', () => {
		expect(layout('route')).toEqual({
			base_path: '',
			directory_path: '/annuaire',
			context: 'lyon3'
		});
	});

	it('home: the directory is the home page, like annuaire.medica.im', () => {
		expect(layout('home')).toEqual({
			base_path: '',
			directory_path: '/',
			context: 'annuaire'
		});
	});

	it('proxied: the directory is the home page under a base path, like unipa.fr', () => {
		expect(layout('proxied')).toEqual({
			base_path: '/annuaire',
			directory_path: '/',
			context: 'unipa'
		});
	});

	it('refuses a layout it does not know', () => {
		expect(() => layout('nowhere')).toThrow();
	});
});
