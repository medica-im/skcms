/**
 * Who wrote a message, as a reader must see it. Anyone can type « Dr Marie
 * Durand » in a form, so a sender is verified only when they were signed in:
 * then the name and role come from their account. A signed-out sender's name
 * is only what they said.
 */
import { describe, expect, it } from 'vitest';
import { author, originParts } from './senders';

const message = { sender_user_uid: null, sender_role: null, sender_name: 'Jean Dupont' } as const;

describe('a signed-in sender', () => {
	it.each(['registered', 'staff', 'administrator', 'superuser'] as const)(
		'is verified as a %s',
		(role) => {
			expect(
				author({ sender_user_uid: 'u1', sender_role: role, sender_name: 'Marie Durand' })
			).toEqual({ verified: true, name: 'Marie Durand', role });
		}
	);

	it('is verified even when their role on this site is unknown', () => {
		expect(author({ sender_user_uid: 'u1', sender_role: null, sender_name: 'Marie Durand' })).toEqual({
			verified: true,
			name: 'Marie Durand',
			role: null
		});
	});
});

describe('a signed-out sender', () => {
	it('is unverified, with the name they typed', () => {
		expect(author(message)).toEqual({ verified: false, name: 'Jean Dupont', role: null });
	});

	it('is unverified even if a role was claimed: only a session gives one', () => {
		expect(author({ ...message, sender_role: 'superuser' })).toMatchObject({ verified: false, role: null });
	});

	it('has no name to show when none was kept', () => {
		expect(author({ ...message, sender_name: null })).toMatchObject({ verified: false, name: null });
	});
});

describe('where a message came from', () => {
	it('is the site for the contact page', () => {
		expect(originParts('site', { site: 'msp.example' })).toEqual({ kind: 'site', site: 'msp.example', parts: [] });
	});

	it('is the effector, its type and its facility for an entry, leaving out what is missing', () => {
		expect(
			originParts('entry', { site: 'msp.example', effector: 'Marie Durand', type: 'Médecin généraliste' })
		).toEqual({ kind: 'entry', site: 'msp.example', parts: ['Marie Durand', 'Médecin généraliste'] });
	});

	it('is a direct message for a user', () => {
		expect(originParts('user', {})).toEqual({ kind: 'user', site: '', parts: [] });
	});
});
