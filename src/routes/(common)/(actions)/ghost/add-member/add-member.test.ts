/**
 * The newsletter form creates a Ghost member the moment it is posted: Ghost's
 * Admin API has no confirmation step of its own, so every post from a bot is a
 * free member and a confirmation e-mail sent to whoever the bot named.
 *
 * Nothing reaches Ghost before the visitor has solved an ALTCHA challenge,
 * which the backend checks. A bot is refused without being told which check
 * caught it: the honeypot and the address pattern answer as if the signup had
 * worked, the proof of work answers with an error a person can act on.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { add } = vi.hoisted(() => ({ add: vi.fn() }));

vi.mock('@ts-ghost/admin-api', () => ({
	TSGhostAdminAPI: class {
		members = { add };
	}
}));
vi.mock('$app/env/private', () => ({ GHOST_ADMIN_API_KEY: 'id:secret' }));
vi.mock('$app/env/public', () => ({ PUBLIC_BLOG_URI: 'https://blog.test' }));
vi.mock('#lib/utils/appUrl.ts', () => ({ APP_URL: 'https://api.test' }));

import { actions } from './+page.server';

const GHOST_OK = { success: true, data: [{ id: '1' }] };

let backend: ReturnType<typeof vi.fn>;

const post = async (fields: Record<string, string>) => {
	const body = new FormData();
	for (const [name, value] of Object.entries(fields)) body.set(name, value);
	return actions.default({
		request: new Request('https://site.test/ghost/add-member', { method: 'POST', body }),
		fetch: backend
	} as unknown as Parameters<typeof actions.default>[0]);
};

const person = { email: 'jean.martin@example.org', altcha: 'solved-payload' };

beforeEach(() => {
	add.mockReset().mockResolvedValue(GHOST_OK);
	backend = vi.fn(async () => new Response(JSON.stringify({ verified: true })));
});

describe('a visitor who solved the challenge', () => {
	it('becomes a member and is sent the confirmation e-mail', async () => {
		const result = await post(person);

		expect(result).toEqual(GHOST_OK);
		expect(add).toHaveBeenCalledWith({ name: undefined, email: person.email }, { send_email: true });
	});

	it('is checked by the backend, with the payload the widget sent', async () => {
		await post(person);

		const [url, init] = backend.mock.calls[0];
		expect(url).toBe('https://api.test/api/v2/altcha/verify');
		expect(JSON.parse(init.body)).toEqual({ payload: 'solved-payload' });
	});

	it("is told Ghost's own refusal, as before", async () => {
		add.mockResolvedValue({ success: false, errors: [{ context: 'existing email address' }] });

		const result = (await post(person)) as { status: number; data: { success: boolean } };

		expect(result.status).toBe(401);
		expect(result.data.success).toBe(false);
	});
});

describe('a post without a valid proof of work', () => {
	const refused = (result: unknown) => {
		const { status, data } = result as { status: number; data: { success: boolean; errors: { context: string }[] } };
		expect(status).toBe(400);
		expect(data.success).toBe(false);
		expect(data.errors[0].context).toBe('altcha');
		expect(add).not.toHaveBeenCalled();
	};

	it('is refused when the backend says the proof is wrong', async () => {
		backend.mockResolvedValue(new Response(JSON.stringify({ verified: false })));

		refused(await post(person));
	});

	it('is refused when there is no proof at all, without asking the backend', async () => {
		refused(await post({ email: person.email }));
		expect(backend).not.toHaveBeenCalled();
	});

	it('is refused when the backend cannot be reached: closed, not open', async () => {
		backend.mockRejectedValue(new Error('connect ECONNREFUSED'));

		refused(await post(person));
	});

	it('is refused when the backend answers with an error', async () => {
		backend.mockResolvedValue(new Response('boom', { status: 500 }));

		refused(await post(person));
	});
});

describe('a bot that is not told it was caught', () => {
	it('fills the honeypot and gets a success that created nothing', async () => {
		const result = await post({ ...person, website: 'https://spam.example' });

		expect(result).toEqual({ success: true });
		expect(add).not.toHaveBeenCalled();
		expect(backend).not.toHaveBeenCalled();
	});

	it('aims at a Gmail inbox through dots, even with a valid proof of work', async () => {
		const result = await post({ ...person, email: 'o.dw.4.ut.bric.eje.s.se@gmail.com' });

		expect(result).toEqual({ success: true });
		expect(add).not.toHaveBeenCalled();
	});
});
