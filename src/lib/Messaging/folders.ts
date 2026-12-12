import type { InboxSummary, Message, OriginKind } from './types';

export const KINDS = ['contact', 'fiches', 'directs'] as const;
export type FolderKind = (typeof KINDS)[number];

export const FOLDERS = ['all', ...KINDS, 'sent', 'settings'] as const;
export type FolderKey = (typeof FOLDERS)[number];

const ORIGIN: Record<FolderKind, OriginKind> = {
	contact: 'site',
	fiches: 'entry',
	directs: 'user'
};

export interface Place {
	folder: FolderKey;
	/** Reading the held-back messages of the folder's kind. */
	unwanted: boolean;
}

const isKind = (folder: FolderKey): folder is FolderKind => (KINDS as readonly string[]).includes(folder);

/** The folder named in the address, or everything: an old or unknown address still lands somewhere. */
export function parseFolder(params: URLSearchParams): Place {
	const raw = params.get('folder') ?? '';
	const folder = (FOLDERS as readonly string[]).includes(raw) ? (raw as FolderKey) : 'all';
	return { folder, unwanted: isKind(folder) && params.get('unwanted') === '1' };
}

/** Whether a folder keeps a message. « Indésirables » is asked of the server, which lists them apart. */
export function matches(folder: FolderKey, message: Pick<Message, 'origin_kind'>): boolean {
	return isKind(folder) ? message.origin_kind === ORIGIN[folder] : true;
}

export interface Folder {
	key: FolderKey;
	unwanted: boolean;
	/** Unread for a kind of inbox, the total for everything; held back and not looked at yet for « Indésirables ». */
	count: number;
	current: boolean;
	/** 1 for the « Indésirables » of a kind. */
	depth: 0 | 1;
	/** Envoyés and Réglages are the reader's own, not a box that receives. */
	own: boolean;
	href: string;
}

const address = (key: FolderKey, unwanted: boolean) =>
	key === 'all' ? '?' : `?folder=${key}${unwanted ? '&unwanted=1' : ''}`;

/** The tree as a mail client shows it: only the kinds of inbox the reader has, then their own two. */
export function foldersFor(inboxes: InboxSummary[], current: Place): Folder[] {
	const folder = (key: FolderKey, unwanted: boolean, count: number, own = false): Folder => ({
		key,
		unwanted,
		count,
		current: current.folder === key && current.unwanted === unwanted,
		depth: unwanted ? 1 : 0,
		own,
		href: address(key, unwanted)
	});

	const tree: Folder[] = [];
	if (inboxes.length) tree.push(folder('all', false, inboxes.reduce((n, i) => n + i.unread, 0)));
	for (const kind of KINDS) {
		const mine = inboxes.filter((i) => i.inbox.kind === ORIGIN[kind]);
		if (!mine.length) continue;
		tree.push(folder(kind, false, mine.reduce((n, i) => n + i.unread, 0)));
		tree.push(folder(kind, true, mine.reduce((n, i) => n + i.unwanted, 0)));
	}
	tree.push(folder('sent', false, 0, true), folder('settings', false, 0, true));
	return tree;
}
