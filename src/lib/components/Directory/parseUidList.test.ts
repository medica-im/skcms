import { describe, it, expect } from 'vitest';
import { parseUidList } from './parseUidList.ts';

describe('parseUidList', () => {
	it('reads the uids of a JSON array', () => {
		expect(parseUidList('["a1","b2"]')).toEqual(['a1', 'b2']);
	});

	it('means no filter when the parameter is absent or empty', () => {
		expect(parseUidList(null)).toEqual([]);
		expect(parseUidList('')).toEqual([]);
	});

	it.each(['abc', '{"a":1}', '5', 'null', '["a1"', '"a1"'])(
		'means no filter, never an exception, for the malformed value %s',
		(param) => {
			expect(parseUidList(param)).toEqual([]);
		}
	);

	it('keeps only the strings of an array', () => {
		expect(parseUidList('["a1",2,null,{"x":1},"b2"]')).toEqual(['a1', 'b2']);
	});
});
