import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * dev.sh brings the backend's dev containers up to date, not merely up.
 *
 * It used to start them only when they were not all running and healthy, so a
 * healthy stack was left as it was: a package added to requirements (altcha)
 * never reached the image, and a setting added to backend/.env never reached
 * the containers. The source is mounted and reloads, so everything else looked
 * current and the new endpoint failed with `No module named 'altcha'`.
 *
 * Two different staleness, two different remedies:
 *
 * - The containers' config and environment: compose labels each container with
 *   a hash of its resolved config, so `up` recreates exactly the services whose
 *   config or .env changed and is a no-op otherwise. It runs every time.
 * - The image: what it installs comes from docker/ and requirements/. `--build`
 *   on every run would rebuild the dev stage whenever src/ changed (it is
 *   copied before the dev layers), minutes for nothing, so the inputs are
 *   fingerprinted and --build is added only when the fingerprint moved.
 *
 * Checked as source text, like the other dev.sh tests: the script ends by
 * starting vite and is not run here.
 */
const source = readFileSync(resolve(__dirname, '../../scripts/dev.sh'), 'utf8');
const backend = source.slice(
	source.indexOf('Checking backend services'),
	source.indexOf('Checking out skvar branch')
);

describe('dev.sh: the backend image follows its build inputs', () => {
	it('fingerprints the files the image is built from', () => {
		expect(source).toMatch(/BACKEND_FINGERPRINT=/);
		const fingerprint = source.slice(source.indexOf('backend_image_inputs()'));
		expect(fingerprint).toMatch(/docker requirements/);
		expect(fingerprint).toMatch(/sha256sum/);
	});

	it('leaves the mounted source out of the fingerprint', () => {
		const fingerprint = source.slice(
			source.indexOf('backend_image_inputs()'),
			source.indexOf('BACKEND_FINGERPRINT=')
		);
		expect(fingerprint).not.toMatch(/\bsrc\b/);
	});

	it('keeps its stamp in the git-ignored logs/', () => {
		expect(source).toMatch(/BACKEND_STAMP="\$REPO_ROOT\/logs\//);
	});

	it('builds when the fingerprint differs from the stamp', () => {
		expect(backend).toMatch(/"\$\(cat "\$BACKEND_STAMP" 2>\/dev\/null \|\| true\)" != "\$BACKEND_FINGERPRINT"/);
		expect(backend).toMatch(/BUILD=\(--build\)/);
	});

	it('runs compose up every time, so a changed .env or compose file recreates the containers', () => {
		expect(backend).not.toMatch(/backend_services_healthy/);
		expect(backend).toMatch(/docker compose -f "\$BACKEND_COMPOSE_FILE" up -d "\$\{BUILD\[@\]\}" --wait/);
	});

	it('records the fingerprint only once the services came up', () => {
		const up = backend.indexOf('up -d "${BUILD[@]}" --wait');
		const record = backend.indexOf('> "$BACKEND_STAMP"');
		expect(up).toBeGreaterThan(-1);
		expect(record).toBeGreaterThan(up);
	});

	it('still runs before the skvar checkout and the server start', () => {
		expect(source.indexOf('BACKEND_FINGERPRINT=')).toBeLessThan(source.indexOf('Checking out skvar branch'));
	});
});
