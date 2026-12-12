<script lang="ts">
	import Fa from 'svelte-fa';
	import { faEnvelope } from '@fortawesome/free-solid-svg-icons';
	import { pushState } from '$app/navigation';
	import { page } from '$app/state';
	import * as m from '$msgs';
	import Dialog from '#lib/Web/Dialog.svelte';
	import ContactForm from './ContactForm.svelte';

	let {
		inboxUid,
		triggerLabel,
		heading,
		signedIn = false,
		retentionMonths = null,
		consent = true
	}: {
		inboxUid: string;
		triggerLabel: string;
		heading: string;
		signedIn?: boolean;
		retentionMonths?: number | null;
		consent?: boolean;
	} = $props();

	let dialog: HTMLDialogElement | undefined = $state();
	let draft = $state('');
	/** Shown beside the button once a message went, until the dialog opens again: no timer to outrun. */
	let sent = $state(false);

	const open = $derived(!!page.state.composing);

	// The dialog follows the history entry: opened by the button, closed by the back button as well
	// as by « Annuler », Esc or a message that went.
	$effect(() => {
		if (open && dialog && !dialog.open) dialog.showModal();
		if (!open && dialog?.open) dialog.close();
	});

	// Esc fires `cancel` on the dialog: it asks like « Annuler » instead of closing at once.
	$effect(() => {
		const element = dialog;
		if (!element) return;
		const onEscape = (event: Event) => cancel(event);
		element.addEventListener('cancel', onEscape);
		return () => element.removeEventListener('cancel', onEscape);
	});

	function start() {
		sent = false;
		draft = '';
		pushState('', { composing: true });
	}

	/** Closes the dialog. What was typed is lost, so asking first when there is something. */
	function cancel(event?: Event) {
		event?.preventDefault();
		if (draft.trim() && !confirm(m.MESSAGING_NEW_CANCEL_CONFIRM())) return;
		draft = '';
		if (page.state.composing) history.back();
	}

	function onSent() {
		sent = true;
		draft = '';
		if (page.state.composing) history.back();
	}

	/** The browser may still close it (a second Esc): the history follows. */
	function closed() {
		if (page.state.composing) history.back();
	}
</script>

<div class="flex flex-wrap items-center gap-3">
	<button
		type="button"
		class="btn min-h-11 gap-1.5 px-3 py-0 variant-filled-primary"
		onclick={start}
		data-testid="form-dialog-open"
	>
		<Fa icon={faEnvelope} />
		<span>{triggerLabel}</span>
	</button>
	{#if sent}
		<p class="text-success-800-100-token" role="status" data-testid="form-dialog-sent">{m.MESSAGING_FORM_SENT()}</p>
	{/if}
</div>

<Dialog
	bind:dialog
	classProp="w-full max-w-full sm:w-[36rem] sm:max-w-[90vw] max-sm:h-dvh max-sm:max-h-dvh max-sm:rounded-none"
	maxHeight="max-h-[92dvh]"
	onclose={closed}
>
	{#if open}
		<div class="space-y-4 p-4" data-testid="form-dialog">
			<h2 class="h3">{heading}</h2>
			<ContactForm
				{inboxUid}
				{signedIn}
				{retentionMonths}
				{consent}
				title={null}
				framed={false}
				bind:body={draft}
				onsent={onSent}
				oncancel={cancel}
			/>
		</div>
	{/if}
</Dialog>
