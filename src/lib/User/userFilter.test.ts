/**
 * Which users the list shows: those whose name or email contains what was typed, and,
 * optionally, one role.
 *
 * A user holds one active access on the site, and its role is the one the list shows
 * (UserCard). The role lives in the URL (?role=...) so the back button, a reload and a shared
 * link keep it; "all" is the absence of the parameter. The typed term does not: it is local to
 * the page, as on the invitations list.
 */
import { describe, it, expect } from 'vitest';
import {
	countByRole,
	filterUsers,
	roleFromParam,
	roleOf,
	roleToParam,
	type FilterableUser
} from './userFilter';

const user = (
	uid: string,
	name: string | null,
	email: string | null,
	role: string | null = 'staff'
): FilterableUser => ({
	uid,
	name,
	email,
	access: role ? [{ uid: `${uid}-access`, role, active: true }] : []
});

const marie = user('marie', 'Marie Dupont', 'marie.dupont@example.org', 'administrator');
const hugo = user('hugo', 'Hugo Évrard', 'h.evrard@example.org', 'staff');
const zoe = user('zoe', null, 'zoe@example.org', 'registered');
const nobody = user('nobody', 'Sans accès', null, null);
const all = [marie, hugo, zoe, nobody];

describe('roleOf', () => {
	it("is the role of the user's active access", () => {
		expect(roleOf(marie)).toBe('administrator');
	});

	it('ignores a superseded access', () => {
		const changed: FilterableUser = {
			uid: 'c',
			name: 'C',
			email: 'c@example.org',
			access: [
				{ uid: 'old', role: 'staff', active: false },
				{ uid: 'new', role: 'administrator', active: true }
			]
		};
		expect(roleOf(changed)).toBe('administrator');
	});

	it('is anonymous when there is none, as the list shows it', () => {
		expect(roleOf(nobody)).toBe('anonymous');
	});
});

describe('filterUsers: the typed term', () => {
	it('keeps everyone when nothing is typed', () => {
		expect(filterUsers(all, { term: '', role: 'all' })).toEqual(all);
		expect(filterUsers(all, { term: '   ', role: 'all' })).toEqual(all);
	});

	it('matches part of the name', () => {
		expect(filterUsers(all, { term: 'dup', role: 'all' }).map((u) => u.uid)).toEqual(['marie']);
	});

	it('matches part of the email', () => {
		expect(filterUsers(all, { term: 'zoe@', role: 'all' }).map((u) => u.uid)).toEqual(['zoe']);
	});

	it('matches an email domain, so everyone at one address is found', () => {
		expect(filterUsers(all, { term: '@example.org', role: 'all' })).toHaveLength(3);
	});

	it('ignores case and accents, in the term and in the data', () => {
		expect(filterUsers(all, { term: 'EVRARD', role: 'all' }).map((u) => u.uid)).toEqual(['hugo']);
		expect(filterUsers(all, { term: 'évrard', role: 'all' }).map((u) => u.uid)).toEqual(['hugo']);
	});

	it('finds a user with no name by email, and one with no email by name', () => {
		expect(filterUsers(all, { term: 'zoe', role: 'all' }).map((u) => u.uid)).toEqual(['zoe']);
		expect(filterUsers(all, { term: 'sans', role: 'all' }).map((u) => u.uid)).toEqual(['nobody']);
	});

	it('finds nobody for a term that matches nothing', () => {
		expect(filterUsers(all, { term: 'zzz', role: 'all' })).toEqual([]);
	});
});

describe('filterUsers: the role', () => {
	it('keeps only that role', () => {
		expect(filterUsers(all, { term: '', role: 'staff' }).map((u) => u.uid)).toEqual(['hugo']);
	});

	it('combines with the term', () => {
		expect(filterUsers(all, { term: 'example', role: 'registered' }).map((u) => u.uid)).toEqual([
			'zoe'
		]);
		expect(filterUsers(all, { term: 'dupont', role: 'staff' })).toEqual([]);
	});
});

describe('countByRole', () => {
	it('counts everyone, and each role', () => {
		expect(countByRole(all)).toEqual({
			all: 4,
			superuser: 0,
			administrator: 1,
			staff: 1,
			registered: 1,
			anonymous: 1
		});
	});
});

describe('the ?role= parameter', () => {
	it('reads a role', () => {
		expect(roleFromParam('administrator')).toBe('administrator');
		expect(roleFromParam('registered')).toBe('registered');
	});

	it('reads nothing, or anything unknown, as all', () => {
		expect(roleFromParam(null)).toBe('all');
		expect(roleFromParam('')).toBe('all');
		expect(roleFromParam('root')).toBe('all');
	});

	it('writes a role, and nothing for all', () => {
		expect(roleToParam('staff')).toBe('staff');
		expect(roleToParam('all')).toBeNull();
	});

	it('reads back what it writes', () => {
		for (const role of ['superuser', 'administrator', 'staff', 'registered', 'anonymous'] as const) {
			expect(roleFromParam(roleToParam(role))).toBe(role);
		}
	});
});
