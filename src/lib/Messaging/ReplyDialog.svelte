<script lang="ts">
	import Fa from 'svelte-fa';
	import { faReply } from '@fortawesome/free-solid-svg-icons';
	import { pushState } from '$app/navigation';
	import { page } from '$app/state';
	import * as m from '$msgs';
	import Dialog from '#lib/Web/Dialog.svelte';
	import { replyToMessage } from '$src/messaging.remote.ts';

	let {
		uid,
		name,
		body,
		onreplied
	}: { uid: string; name: string; body: string; onreplied?: () => void | Promise<void> } = $props();

	let dialog: HTMLDialogElement | undefined = $state();
	let answer = $state('');
	let sending = $state(false);
	let failed = $state(false);
	/** Refused because the member no longer receives direct messages, or left: email or phone is left. */
	let refused = $state(false);
	/** Shown beside the button once the answer went, until the dialog opens again: no timer to outrun. */
	let sent = $state(false);

	const open = $derived(!!page.state.replying);

	// The dialog follows the history entry, laid over the one that keeps a message open on a
	// phone: the back button closes the answer and leaves the message where it was.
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
		failed = false;
		answer = '';
		pushState('', { ...page.state, replying: true });
	}

	/** Closes the dialog. What was typed is lost, so asking first when there is something. */
	function cancel(event?: Event) {
		event?.preventDefault();
		if (answer.trim() && !confirm(m.MESSAGING_NEW_CANCEL_CONFIRM())) return;
		answer = '';
		if (page.state.replying) history.back();
	}

	/** The browser may still close it (a second Esc): the history follows. */
	function closed() {
		if (page.state.replying) history.back();
	}

	async function send(event: SubmitEvent) {
		event.preventDefault();
		sending = true;
		failed = false;
		try {
			const outcome = await replyToMessage({ uid, body: answer });
			if (!outcome.success) {
				failed = true;
				refused = outcome.status === 409;
				return;
			}
			answer = '';
			sent = true;
			if (page.state.replying) history.back();
			await onreplied?.();
		} catch {
			failed = true;
		} finally {
			sending = false;
		}
	}
</script>

<div class="flex flex-wrap items-center gap-3">
	<button
		type="button"
		class="btn min-h-11 gap-1.5 px-3 py-0 variant-filled-primary"
		onclick={start}
		data-testid="reply-open"
	>
		<Fa icon={faReply} />
		<span>{m.MESSAGING_REPLY_OPEN()}</span>
	</button>
	{#if sent}
		<p class="text-success-800-100-token" role="status" data-testid="reply-sent">{m.MESSAGING_REPLY_SENT()}</p>
	{/if}
</div>

<Dialog
	bind:dialog
	classProp="w-full max-w-full sm:w-[36rem] sm:max-w-[90vw] max-sm:h-dvh max-sm:max-h-dvh max-sm:rounded-none"
	maxHeight="max-h-[92dvh]"
	onclose={closed}
>
	{#if open}
		<form class="space-y-4 p-4" onsubmit={send} data-testid="reply-dialog">
			<h2 class="h3">{m.MESSAGING_REPLY_TO({ name })}</h2>
			<blockquote
				class="line-clamp-3 whitespace-pre-line border-l-4 border-surface-400-500-token pl-3 text-surface-700-200-token"
			>
				{body}
			</blockquote>
			<textarea
				class="textarea min-h-40"
				rows="6"
				maxlength="5000"
				required
				aria-label={m.MESSAGING_REPLY_BODY()}
				bind:value={answer}
			></textarea>
			{#if failed}
				<p class="text-error-700-200-token" role="alert">
					{refused ? m.MESSAGING_REPLY_REFUSED() : m.MESSAGING_REPLY_ERROR()}
				</p>
			{/if}
			<div class="flex flex-wrap items-center gap-3">
				<button type="submit" class="btn min-h-11 px-4 variant-filled-primary" disabled={sending || !answer.trim()}>
					{m.MESSAGING_REPLY_SEND()}
				</button>
				<button type="button" class="btn min-h-11 px-4 variant-ghost-surface" onclick={() => cancel()}>
					{m.CANCEL()}
				</button>
			</div>
		</form>
	{/if}
</Dialog>
