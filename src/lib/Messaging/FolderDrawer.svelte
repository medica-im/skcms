<script lang="ts">
	import Fa from 'svelte-fa';
	import { faBars } from '@fortawesome/free-solid-svg-icons';
	import { goto, pushState } from '$app/navigation';
	import { page } from '$app/state';
	import * as m from '$msgs';
	import Dialog from '#lib/Web/Dialog.svelte';
	import Folders from './Folders.svelte';
	import type { Folder } from './folders';

	let { folders, title }: { folders: Folder[]; title: string } = $props();

	let dialog: HTMLDialogElement | undefined = $state();

	const open = $derived(!!page.state.folders);
	const unread = $derived(folders.find((folder) => folder.key === 'all')?.count ?? 0);

	// The drawer follows the history entry: opened by the hamburger, closed by the back button,
	// by Esc or by a tap beside it.
	$effect(() => {
		if (open && dialog && !dialog.open) dialog.showModal();
		if (!open && dialog?.open) dialog.close();
	});

	$effect(() => {
		const element = dialog;
		if (!element) return;
		const onEscape = (event: Event) => {
			event.preventDefault();
			close();
		};
		// The dialog itself is hit only beside its content: that is the backdrop.
		const onBackdrop = (event: MouseEvent) => {
			if (event.target === element) close();
		};
		element.addEventListener('cancel', onEscape);
		element.addEventListener('click', onBackdrop);
		return () => {
			element.removeEventListener('cancel', onEscape);
			element.removeEventListener('click', onBackdrop);
		};
	});

	function close() {
		if (page.state.folders) history.back();
	}

	/** The browser may still close it: the history follows. */
	const closed = close;

	function start() {
		pushState('', { ...page.state, folders: true });
	}

	/**
	 * Goes back out of the drawer's entry, then opens the folder as a page of its own: back then
	 * returns to the folder read before, with its messages. Replacing the drawer's entry instead
	 * made back change the address without loading the folder it returned to.
	 */
	async function pick(href: string) {
		if (page.state.folders) {
			history.back();
			for (let waited = 0; page.state.folders && waited < 1_000; waited += 20) {
				await new Promise((resolve) => setTimeout(resolve, 20));
			}
		}
		await goto(href);
	}
</script>

<div class="flex min-w-0 items-center gap-1">
	<button
		type="button"
		class="btn-icon min-h-11 min-w-11 shrink-0"
		aria-label={m.MESSAGING_FOLDERS_OPEN()}
		onclick={start}
		data-testid="folders-open"
	>
		<Fa icon={faBars} />
	</button>
	<span class="truncate text-xl font-semibold" data-testid="folder-title">{title}</span>
	{#if unread}<span class="font-semibold">{unread}</span>{/if}
</div>

<Dialog
	bind:dialog
	classProp="!ml-0 !mr-auto !my-0 w-[85%] max-w-xs h-dvh rounded-none"
	maxHeight="max-h-dvh"
	onclose={closed}
>
	{#if open}
		<div class="p-2" data-testid="folder-drawer">
			<Folders {folders} onpick={pick} />
		</div>
	{/if}
</Dialog>
