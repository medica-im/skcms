export type MessageStatus = 'new' | 'read' | 'answered' | 'archived';
export type OriginKind = 'site' | 'entry' | 'user';
export type Audience = 'public' | 'staff' | 'administrator';
export type SenderRole = 'registered' | 'staff' | 'administrator' | 'superuser';

export interface StoredLink {
	url: string;
	host: string;
	host_ascii: string;
	flagged: boolean;
}

/** Where a message was sent from, as it was when it was sent. */
export interface Origin {
	site?: string;
	effector?: string;
	type?: string;
	facility?: string;
}

export interface Message {
	uid: string;
	inbox_uid: string;
	org_uid: string;
	origin_kind: OriginKind;
	origin: Origin;
	sender_user_uid: string | null;
	sender_role: SenderRole | null;
	sender_name: string | null;
	sender_email: string | null;
	sender_phone: string | null;
	body: string;
	links: StoredLink[];
	status: MessageStatus;
	quarantine_reason: string | null;
	created_at: string;
	/** Reached a recipient, and first opened: what the sender sees as ticks. */
	delivered_at?: string | null;
	read_at?: string | null;
	/** Only in a reader's list of an inbox several people read: who else has seen it. */
	shared?: boolean;
	seen_by?: Viewer[];
	/** In the sent box, who a direct message went to; empty for a form message. */
	recipients?: string[];
}

/** A reader who has seen a message; the picture only for staff and above. */
export interface Viewer {
	user_uid: string;
	name: string | null;
	avatar?: { sm: string; lg: string } | null;
	seen_at: string;
}

/** What an administrator may know of a message: never what it says. */
export interface MessageMetadata {
	uid: string;
	inbox_uid: string;
	origin_kind: OriginKind;
	origin: Origin;
	status: MessageStatus;
	quarantine_reason: string | null;
	signed_in: boolean;
	sender_role: SenderRole | null;
	link_count: number;
	created_at: string;
}

export interface Inbox {
	uid: string;
	kind: OriginKind;
	enabled: boolean;
	audience: Audience;
	org_uid: string;
}

export interface InboxSummary {
	inbox: Inbox;
	unread: number;
	/** Held back as unwanted and not looked at yet. */
	unwanted: number;
	with_body: boolean;
	/** Whether a new message is emailed to this reader: on until they turn it off. */
	notify: boolean;
	/** For an entry inbox, whom it is about, to tell an owner's several entries apart. */
	entry: Origin | null;
}

export interface Member {
	uid: string;
	email: string | null;
	name: string | null;
}

export interface Reader extends Member {
	with_body: boolean;
	notify: boolean;
}

export interface SiteSettings {
	entry_forms: boolean;
	user_inbox: boolean;
	retention_months: number;
}

export interface SiteSettingsOut {
	settings: SiteSettings;
	contact_inbox: Inbox;
	readers: Reader[];
}

/** A member who accepts direct messages: a name and an inbox, never an address. */
export interface Recipient {
	user_uid: string;
	name: string | null;
	inbox_uid: string;
	/** Only given to staff and above, who may see members' pictures. */
	avatar?: { sm: string; lg: string } | null;
}

/** An entry's form or a user's direct messages, as its owner sees it. */
export interface PersonalInbox {
	/** Whether the site offers this kind of inbox at all. */
	available: boolean;
	inbox: Inbox | null;
	readers: Reader[];
}

export interface ContactInbox {
	uid: string | null;
	open: boolean;
	/** How long the site keeps messages, told to whoever writes. */
	retention_months?: number | null;
}

/** A problem the backend found with what the sender typed. */
export interface Problem {
	field: 'name' | 'contact' | 'email' | 'phone';
	code: string;
	suggestion: string | null;
}
