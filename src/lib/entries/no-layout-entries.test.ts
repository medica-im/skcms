/**
 * The directory's entries are loaded by the page that shows them, never by a layout.
 *
 * The root layout once loaded them for every page, and every page's HTML carried every
 * member's name, slug and photo: a search engine paired one member's search with another's
 * picture. Layouts that loaded them for a subtree did the same below them, and a page that
 * read them from `parent()` broke on every site whose layout no longer did (2026-12-18).
 *
 * Checked as source text across src/routes, the checked-out skvar branch included; the
 * other branches are covered by their own site tests in test-all.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const routes = resolve(import.meta.dirname, '../../routes');

function loadFiles(dir: string, found: string[] = []): string[] {
	for (const entry of readdirSync(dir)) {
		const path = join(dir, entry);
		if (statSync(path).isDirectory()) {
			if (entry !== 'node_modules' && entry !== 'tests') loadFiles(path, found);
		} else if (/^\+(page|layout)(\.server)?\.ts$/.test(entry)) {
			found.push(path);
		}
	}
	return found;
}

const withoutComments = (text: string) =>
	text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const loads = loadFiles(routes).map((path) => ({
	name: relative(routes, path),
	text: withoutComments(readFileSync(path, 'utf8'))
}));

describe('the entries of the directory', () => {
	it('are looked for in the route loads — otherwise the checks below prove nothing', () => {
		expect(loads.filter((l) => l.name.startsWith('(skvar)')).length).toBeGreaterThan(0);
		expect(loads.length).toBeGreaterThan(20);
	});

	it('are loaded by no layout', () => {
		const offenders = loads
			.filter((l) => /\+layout(\.server)?\.ts$/.test(l.name))
			.filter((l) => /loadEntries|getEntries|\/api\/v2\/entries\b/.test(l.text))
			.map((l) => l.name);
		expect(offenders, 'load them in the page that shows them').toEqual([]);
	});

	it('are read from no parent layout', () => {
		const offenders = loads
			.filter((l) => /\{[^}]*\bentries\b[^}]*\}\s*=\s*await\s+(event\.)?parent\(\)/.test(l.text))
			.map((l) => l.name);
		expect(offenders, 'no layout provides them: load them in the page').toEqual([]);
	});
});
