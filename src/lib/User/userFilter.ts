/**
 * Which users the list shows: those whose name or email contains what was typed, and,
 * optionally, one role. The rules and why: see userFilter.test.ts.
 */
import { normalize } from '#lib/helpers/stringHelpers.ts';
import type { Role } from '#lib/interfaces/v2/invitee.ts';

/** A role, or everything. */
export type RoleFilter = 'all' | Role;

export const ROLES: readonly Role[] = [
	'superuser',
	'administrator',
	'staff',
	'registered',
	'anonymous'
];

export type FilterableUser = {
	uid: string;
	name: string | null;
	email: string | null;
	access: { uid: string; role: string; active?: boolean | null }[];
};

/** The role of the user's active access; 'anonymous' when there is none, as UserCard shows it. */
export function roleOf(user: Pick<FilterableUser, 'access'>): Role {
	const active = user.access.find((a) => a.active !== false);
	return (active?.role ?? 'anonymous') as Role;
}

/** The users matching the term (name or email, ignoring case and accents) and the role. */
export function filterUsers<T extends FilterableUser>(
	users: T[],
	{ term, role }: { term: string; role: RoleFilter }
): T[] {
	const wanted = normalize(term.trim());
	return users.filter((user) => {
		if (role !== 'all' && roleOf(user) !== role) return false;
		if (!wanted) return true;
		return (
			(user.name != null && normalize(user.name).includes(wanted)) ||
			(user.email != null && normalize(user.email).includes(wanted))
		);
	});
}

export function countByRole(users: Pick<FilterableUser, 'access'>[]): Record<RoleFilter, number> {
	const counts: Record<RoleFilter, number> = {
		all: users.length,
		superuser: 0,
		administrator: 0,
		staff: 0,
		registered: 0,
		anonymous: 0
	};
	for (const user of users) counts[roleOf(user)]++;
	return counts;
}

/** The ?role= values are the role names themselves. Anything else is "all". */
export function roleFromParam(value: string | null): RoleFilter {
	return ROLES.find((role) => role === value) ?? 'all';
}

/** null for "all": the parameter is simply left out. */
export function roleToParam(filter: RoleFilter): string | null {
	return filter === 'all' ? null : filter;
}
