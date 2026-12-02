/**
 * Editing whether an entry is free and whether it is anonymous (the « Accès » facts).
 *
 * Both are three-valued: yes, no, or not said. Not said is what the backend stores as null
 * and means "unknown", never "no", so the dialog offers all three and sends null for the
 * third. It saves only what changed, through the entry's PATCH (owner or creator,
 * administrators, superusers: the backend's rule), and the pen is the page's edit mode's.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page as screen } from 'vitest/browser';
import * as m from '$msgs';
import EntryAccessEdit from './EntryAccessEdit.svelte';
import '../../../app.postcss';

document.body.dataset.theme = 'wintry';

const remote = vi.hoisted(() => ({ patchCommand: vi.fn() }));
const nav = vi.hoisted(() => ({ invalidate: vi.fn() }));
vi.mock('../../../entry.remote', () => remote);
vi.mock('$app/navigation', () => nav);

beforeEach(() => {
	remote.patchCommand.mockReset();
	nav.invalidate.mockReset();
	nav.invalidate.mockResolvedValue(undefined);
});

const pen = () => screen.getByRole('button', { name: m.ENTRY_ACCESS_EDIT() });
const save = () => screen.getByRole('button', { name: m.ENTRY_ACCESS_SAVE() });
const choice = (fact: string, answer: string) =>
	screen.getByRole('group', { name: fact }).getByRole('radio', { name: answer, exact: true });
const FREE = () => m.DIRECTORY_FACET_FREE();
const ANONYMOUS = () => m.DIRECTORY_FACET_ANONYMOUS();

const open = (props: { free: boolean | null; anonymous_care: boolean | null }) => {
	render(EntryAccessEdit, { props: { ...props, entryUid: 'e1' } });
	return pen().click();
};

describe('editing free and anonymous', () => {
	it('shows a yes and a no as the entry says them', async () => {
		await open({ free: true, anonymous_care: false });
		await expect.element(choice(FREE(), m.ENTRY_ACCESS_YES())).toBeChecked();
		await expect.element(choice(ANONYMOUS(), m.ENTRY_ACCESS_NO())).toBeChecked();
	});

	it('shows what the entry never stated as not stated, not as a no', async () => {
		await open({ free: null, anonymous_care: null });
		await expect.element(choice(FREE(), m.ENTRY_ACCESS_UNKNOWN())).toBeChecked();
		await expect.element(choice(ANONYMOUS(), m.ENTRY_ACCESS_UNKNOWN())).toBeChecked();
	});

	it('cannot save before anything changes', async () => {
		await open({ free: true, anonymous_care: null });
		await expect.element(save()).toBeDisabled();
	});

	it('saves only the fact that changed', async () => {
		remote.patchCommand.mockResolvedValue({ success: true, status: 201 });
		nav.invalidate.mockImplementation(() => new Promise(() => {}));
		await open({ free: null, anonymous_care: true });
		await choice(FREE(), m.ENTRY_ACCESS_YES()).click();
		await save().click();
		expect(remote.patchCommand).toHaveBeenCalledWith({ entry: 'e1', free: true });
		await expect.element(screen.getByText(m.ENTRY_ACCESS_SAVED())).toBeVisible();
		expect(nav.invalidate).toHaveBeenCalledWith('entry:now');
	});

	it('sends false for a no, and null to forget what was said', async () => {
		remote.patchCommand.mockResolvedValue({ success: true, status: 201 });
		await open({ free: true, anonymous_care: true });
		await choice(FREE(), m.ENTRY_ACCESS_NO()).click();
		await choice(ANONYMOUS(), m.ENTRY_ACCESS_UNKNOWN()).click();
		await save().click();
		expect(remote.patchCommand).toHaveBeenCalledWith({
			entry: 'e1',
			free: false,
			anonymous_care: null
		});
	});

	it('is back to what the entry says when reopened after a cancel', async () => {
		await open({ free: true, anonymous_care: null });
		await choice(FREE(), m.ENTRY_ACCESS_NO()).click();
		await screen.getByRole('button', { name: m.CANCEL() }).click();
		await pen().click();
		await expect.element(choice(FREE(), m.ENTRY_ACCESS_YES())).toBeChecked();
		await expect.element(save()).toBeDisabled();
	});

	it('gives every choice a 44px target', async () => {
		await open({ free: null, anonymous_care: null });
		const small = screen
			.getByTestId('entry-access-dialog')
			.getByRole('radio')
			.elements()
			.map((el) => el.closest('label')!.getBoundingClientRect().height)
			.filter((height) => height < 44);
		expect(small).toEqual([]);
	});

	it('says so, and stays open, when the server refuses', async () => {
		remote.patchCommand.mockResolvedValue({ success: false, status: 403 });
		await open({ free: null, anonymous_care: null });
		await choice(FREE(), m.ENTRY_ACCESS_YES()).click();
		await save().click();
		await expect
			.element(screen.getByTestId('entry-access-refusal'))
			.toHaveTextContent(m.ENTRY_DESCRIPTION_ERROR_NOT_ALLOWED());
		await expect.element(save()).toBeVisible();
		expect(nav.invalidate).not.toHaveBeenCalled();
	});

	it('says so when the save fails for another reason, or never reaches the server', async () => {
		remote.patchCommand.mockResolvedValueOnce({ success: false, status: 500 });
		await open({ free: null, anonymous_care: null });
		await choice(FREE(), m.ENTRY_ACCESS_YES()).click();
		await save().click();
		await expect
			.element(screen.getByTestId('entry-access-refusal'))
			.toHaveTextContent(m.ENTRY_DESCRIPTION_ERROR_FAILED());
		remote.patchCommand.mockRejectedValueOnce(new Error('network'));
		await save().click();
		await expect
			.element(screen.getByTestId('entry-access-refusal'))
			.toHaveTextContent(m.ENTRY_DESCRIPTION_ERROR_FAILED());
	});
});
