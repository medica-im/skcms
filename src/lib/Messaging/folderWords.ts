import * as m from '$msgs';
import type { FolderKey } from './folders';

export const folderWords: Record<FolderKey, () => string> = {
	all: () => m.MESSAGING_FOLDER_ALL(),
	contact: () => m.MESSAGING_FOLDER_CONTACT(),
	fiches: () => m.MESSAGING_FOLDER_FICHES(),
	directs: () => m.MESSAGING_FOLDER_DIRECTS(),
	sent: () => m.MESSAGING_TAB_SENT(),
	settings: () => m.MESSAGING_TAB_SETTINGS()
};

/** What a folder is called, « Indésirables » under its kind included. */
export function folderTitle(folder: FolderKey, unwanted: boolean): string {
	return unwanted ? `${folderWords[folder]()} · ${m.MESSAGING_FOLDER_UNWANTED()}` : folderWords[folder]();
}
