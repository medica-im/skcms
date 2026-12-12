/**
 * Whether a site's contact page shows its form: the site's contact inbox, asked of the backend
 * with the visitor's session, since who may write depends on their role. A page must never fail
 * because of it: an answer that can't be had reads as a closed form, and says why in the log.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadContactInbox } from './contactInbox';

const closed = { uid: null, open: false };

afterEach(() => vi.restoreAllMocks());

describe('loadContactInbox', () => {
	it('gives the open inbox the backend answers', async () => {
		const inbox = { uid: 'i1', open: true, retention_months: 12 };
		const fetcher = vi.fn(async () => new Response(JSON.stringify(inbox), { status: 200 }));

		expect(await loadContactInbox(fetcher)).toEqual(inbox);
		expect(fetcher).toHaveBeenCalledWith(expect.stringMatching(/\/api\/v2\/contact-inbox$/));
	});

	it('gives a closed one as it is', async () => {
		const fetcher = vi.fn(async () => new Response(JSON.stringify(closed), { status: 200 }));

		expect(await loadContactInbox(fetcher)).toEqual(closed);
	});

	it('reads a refused call as a closed form, and logs it', async () => {
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		const fetcher = vi.fn(async () => new Response('', { status: 502 }));

		expect(await loadContactInbox(fetcher)).toEqual(closed);
		expect(log).toHaveBeenCalled();
	});

	it('reads an unreachable backend as a closed form, and logs it', async () => {
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		const fetcher = vi.fn(async () => {
			throw new TypeError('fetch failed');
		});

		expect(await loadContactInbox(fetcher)).toEqual(closed);
		expect(log).toHaveBeenCalled();
	});
});
