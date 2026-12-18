import { describe, expect, it } from 'vitest';
import { associationView } from './views.ts';
import type { Entry } from '#lib/store/directoryStoreInterface.ts';

const entry = (effector_uid: string, name: string) => ({ effector_uid, name }) as Entry;

describe('the association page', () => {
	it('carries the entries of its officers and board members, no other', () => {
		const directory = [entry('e1', 'Officer'), entry('e2', 'Board member'), entry('e3', 'Stranger')];
		const view = associationView([{ effector_uid: 'e1' }], [{ effector_uid: 'e2' }])(directory);
		expect(view.map((e) => e.name)).toEqual(['Officer', 'Board member']);
	});
});
