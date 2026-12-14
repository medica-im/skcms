import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * No zod older than 4.6.6 in what is installed.
 *
 * Before 4.6.6, validating a large array against a schema with no length limit could exhaust the
 * memory of the process (GHSA-mrhx-c7xc-m3w5). It is the one audit finding that reaches the
 * production image, through @ts-ghost/admin-api, which pins zod at exactly 4.3.5: only an
 * override gets past that pin, and a later install that dropped it would bring the old zod back
 * without any test noticing.
 */
const LOCKFILE = new URL('../../pnpm-lock.yaml', import.meta.url).pathname;
const FIXED = [4, 6, 6];

/** The versions of a package that are installed: its entries under packages and snapshots, not the overrides line. */
const versionsOf = (name: string) =>
	[
		...readFileSync(LOCKFILE, 'utf8').matchAll(
			new RegExp(`^ {2}${name}@(\\d+\\.\\d+\\.\\d+):( \\{\\})?$`, 'gm')
		)
	]
		.map((found) => found[1])
		.filter((version, index, all) => all.indexOf(version) === index);

const atLeast = (version: string, minimum: number[]) => {
	const parts = version.split('.').map(Number);
	for (let i = 0; i < minimum.length; i++) {
		if (parts[i] !== minimum[i]) return parts[i] > minimum[i];
	}
	return true;
};

describe('zod in the lockfile', () => {
	it('is installed at least once, so this test looks at something', () => {
		expect(versionsOf('zod').length).toBeGreaterThan(0);
	});

	it('is never older than 4.6.6', () => {
		expect(versionsOf('zod').filter((version) => !atLeast(version, FIXED))).toEqual([]);
	});
});
