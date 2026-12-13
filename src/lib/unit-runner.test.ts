import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

/**
 * How test-all runs vitest.
 *
 * On 2026-12-13 the unit phase of a run sat silent for 40 minutes, a browser
 * page stalled with nothing in vitest to give up on it: a healthy phase takes
 * about 75 seconds, and the reporter prints no file before the end, so the log
 * could not say which one it was waiting for. The phase has a limit, and the
 * log names each test as it finishes.
 */

const LIB = resolve(__dirname, '../../scripts/lib/unit-runner.sh');

function runner(env: Record<string, string> = {}, ...args: string[]) {
	const result = spawnSync('bash', ['-c', `source "${LIB}"; unit_runner "$@"`, 'bash', ...args], {
		encoding: 'utf8',
		env: { ...process.env, UNIT_TIMEOUT: '', UNIT_HAS_XVFB: '', ...env }
	});
	return result.stdout.trim().split(' ');
}

describe('the vitest command of the unit phase', () => {
	it('gives up after 10 minutes, eight times what a healthy phase takes', () => {
		expect(runner().slice(0, 3)).toEqual(['timeout', '--kill-after=30', '600']);
	});

	it('takes another limit from UNIT_TIMEOUT', () => {
		expect(runner({ UNIT_TIMEOUT: '90' })[2]).toBe('90');
	});

	it('names each test as it finishes, so a stall shows where it stopped', () => {
		expect(runner()).toContain('--reporter=verbose');
	});

	it('runs in a virtual display when there is one, the limit outside it', () => {
		const words = runner({ UNIT_HAS_XVFB: '1' });

		expect(words.slice(3, 5)).toEqual(['xvfb-run', '-a']);
		expect(words.slice(5, 7)).toEqual(['npx', 'vitest']);
	});

	it('runs without one when there is none', () => {
		expect(runner({ UNIT_HAS_XVFB: '0' })).not.toContain('xvfb-run');
	});

	it('passes on what it is given, the project or the files', () => {
		expect(runner({}, '--project', 'unit').slice(-2)).toEqual(['--project', 'unit']);
	});
});
