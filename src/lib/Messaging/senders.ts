import type { Message, Origin, OriginKind, SenderRole } from './types';

export interface Author {
	verified: boolean;
	name: string | null;
	role: SenderRole | null;
}

/** Verified only by a session: the backend takes name and role from it, never from the form. */
export function author(
	message: Pick<Message, 'sender_user_uid' | 'sender_role' | 'sender_name'>
): Author {
	if (message.sender_user_uid === null) {
		return { verified: false, name: message.sender_name, role: null };
	}
	return { verified: true, name: message.sender_name, role: message.sender_role };
}

export interface OriginParts {
	kind: OriginKind;
	site: string;
	/** An entry's effector, type and facility, those that were kept. */
	parts: string[];
}

export function originParts(kind: OriginKind, origin: Origin): OriginParts {
	const parts =
		kind === 'entry'
			? [origin.effector, origin.type, origin.facility].filter((p): p is string => !!p)
			: [];
	return { kind, site: origin.site ?? '', parts };
}
