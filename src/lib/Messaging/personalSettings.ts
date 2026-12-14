import type { InboxSummary, PersonalInbox } from './types';

export interface Offered {
	/** Direct messages: the switch, and the email choices of the user's own inbox while on. */
	direct: { enabled: boolean; summary: InboxSummary | null } | null;
	/** The owned entries whose contact form is open. */
	entries: InboxSummary[];
	/** The site's contact page, for its readers. */
	site: InboxSummary | null;
}

/** The personal settings that apply to this user; none is offered that does not. */
export function sections(direct: PersonalInbox | null, inboxes: InboxSummary[]): Offered {
	const offersDirect = !!direct?.available && !!direct.inbox;
	const enabled = !!direct?.inbox?.enabled;
	return {
		direct: offersDirect
			? { enabled, summary: enabled ? (inboxes.find((s) => s.inbox.kind === 'user') ?? null) : null }
			: null,
		entries: inboxes.filter((s) => s.inbox.kind === 'entry' && s.inbox.enabled),
		site: inboxes.find((s) => s.inbox.kind === 'site') ?? null
	};
}

export type SummaryLine = 'direct_off' | 'email_off';

/** What the dashboard says of the settings: only what differs from how they come. */
export function summaryLines(direct: PersonalInbox | null, inboxes: InboxSummary[]): SummaryLine[] {
	const offered = sections(direct, inboxes);
	const emailing = [offered.direct?.summary, ...offered.entries, offered.site].filter(
		(s): s is InboxSummary => !!s
	);
	const lines: SummaryLine[] = [];
	if (offered.direct && !offered.direct.enabled) lines.push('direct_off');
	if (emailing.length && emailing.every((s) => !s.notify)) lines.push('email_off');
	return lines;
}
