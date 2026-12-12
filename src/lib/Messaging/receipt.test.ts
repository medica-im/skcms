/**
 * Where a sent message stands, as its sender sees it: sent, then delivered once it reached a
 * recipient, then read at the first sight. The latest step that happened is the one shown, with
 * its time, in a list and in the detail alike.
 */
import { describe, expect, it } from 'vitest';
import { receiptOf } from './receipt';

const at = (hour: number) => `2026-12-11T${String(hour).padStart(2, '0')}:00:00Z`;
const message = (over: Partial<{ created_at: string; delivered_at: string | null; read_at: string | null }> = {}) => ({
	created_at: at(9),
	delivered_at: null,
	read_at: null,
	...over
});

describe('the latest step', () => {
	it('is sent when nothing else happened yet', () => {
		expect(receiptOf(message())).toEqual({ state: 'sent', at: at(9) });
	});

	it('is delivered once it reached a recipient', () => {
		expect(receiptOf(message({ delivered_at: at(10) }))).toEqual({ state: 'delivered', at: at(10) });
	});

	it('is read at the first sight, even when delivery was never recorded', () => {
		expect(receiptOf(message({ delivered_at: at(10), read_at: at(11) }))).toEqual({ state: 'read', at: at(11) });
		expect(receiptOf(message({ read_at: at(11) }))).toEqual({ state: 'read', at: at(11) });
	});
});
