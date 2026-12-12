<script lang="ts">
	import Fa from 'svelte-fa';
	import { faPenToSquare, faXmark } from '@fortawesome/free-solid-svg-icons';
	import { pushState } from '$app/navigation';
	import { page } from '$app/state';
	import * as m from '$msgs';
	import { APP_URL } from '#lib/utils/appUrl.ts';
	import Dialog from '#lib/Web/Dialog.svelte';
	import UserPicture from '#lib/User/UserPicture.svelte';
	import ContactForm from './ContactForm.svelte';
	import type { Recipient } from './types';

	let dialog: HTMLDialogElement | undefined = $state();
	let query = $state('');
	let found = $state<Recipient[]>([]);
	let searched = $state(false);
	let chosen = $state<Recipient | null>(null);
	let draft = $state('');
	/** Who the last message went to, shown until the dialog opens again: no timer to outrun. */
	let sentTo = $state<string | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;

	const open = $derived(!!page.state.composing);
	const label = (recipient: Recipient) => recipient.name || m.MESSAGING_SENDER_NO_NAME();

	// The dialog follows the history entry: opened by « Écrire un message », closed by the
	// back button as well as by « Annuler » or after sending.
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

	/** The browser may still close it (a second Esc): the history follows. */
	function closed() {
		if (page.state.composing) history.back();
	}

	function start() {
		sentTo = null;
		chosen = null;
		query = '';
		found = [];
		searched = false;
		draft = '';
		pushState('', { composing: true });
	}

	function search() {
		clearTimeout(timer);
		const q = query.trim();
		if (!q) {
			found = [];
			searched = false;
			return;
		}
		timer = setTimeout(async () => {
			try {
				const response = await fetch(`${APP_URL}/api/v2/direct-recipients?q=${encodeURIComponent(q)}`, {
					credentials: 'same-origin'
				});
				found = response.ok ? (await response.json()).recipients.slice(0, 8) : [];
			} catch {
				found = [];
			}
			searched = true;
		}, 200);
	}

	function choose(recipient: Recipient) {
		chosen = recipient;
		query = '';
		found = [];
		searched = false;
	}

	/** Closes the dialog. What was typed is lost, so asking first when there is something. */
	function cancel(event?: Event) {
		event?.preventDefault();
		if (draft.trim() && !confirm(m.MESSAGING_NEW_CANCEL_CONFIRM())) return;
		draft = '';
		if (page.state.composing) history.back();
	}

	function sent() {
		sentTo = chosen ? label(chosen) : null;
		draft = '';
		if (page.state.composing) history.back();
	}
</script>

<div class="flex flex-wrap items-center gap-3">
	<button type="button" class="btn min-h-11 gap-1.5 px-3 py-0 variant-filled-primary" onclick={start} data-testid="compose-open">
		<Fa icon={faPenToSquare} />
		<span>{m.MESSAGING_COMPOSE_OPEN()}</span>
	</button>
	{#if sentTo}
		<p class="text-success-800-100-token" role="status" data-testid="new-message-sent">
			{m.MESSAGING_NEW_SENT({ name: sentTo })}
		</p>
	{/if}
</div>

<Dialog
	bind:dialog
	classProp="w-full max-w-full sm:w-[36rem] sm:max-w-[90vw] max-sm:h-dvh max-sm:max-h-dvh max-sm:rounded-none"
	maxHeight="max-h-[92dvh]"
	onclose={closed}
>
	{#if open}
		<div class="space-y-4 p-4" data-testid="compose">
			<h2 class="h3">{m.MESSAGING_NEW_TITLE()}</h2>

			<div class="space-y-2">
				<span class="font-semibold" id="compose-to">{m.MESSAGING_COMPOSE_TO()}</span>
				{#if chosen}
					<div class="flex items-center gap-2" data-testid="compose-recipient">
						<span class="inline-flex min-h-11 items-center gap-2 rounded-token border border-surface-400-500-token px-3">
							<UserPicture picture={chosen.avatar} size="xs" />
							<span>{label(chosen)}</span>
							<button
								type="button"
								class="inline-flex min-h-11 min-w-11 items-center justify-center"
								aria-label={m.MESSAGING_COMPOSE_REMOVE({ name: label(chosen) })}
								onclick={() => (chosen = null)}
							>
								<Fa icon={faXmark} />
							</button>
						</span>
					</div>
				{:else}
					<input
						class="input min-h-11"
						type="search"
						role="combobox"
						aria-labelledby="compose-to"
						aria-expanded={found.length > 0}
						aria-controls="compose-results"
						autocomplete="off"
						placeholder={m.MESSAGING_COMPOSE_SEARCH()}
						bind:value={query}
						oninput={search}
					/>
					{#if found.length}
						<ul class="space-y-1" id="compose-results" role="listbox" data-testid="recipients">
							{#each found as recipient (recipient.user_uid)}
								<li role="option" aria-selected="false">
									<button
										type="button"
										class="flex min-h-11 w-full items-center gap-2 rounded-token px-3 text-left hover:variant-soft-primary"
										aria-label={m.MESSAGING_NEW_CHOOSE({ name: label(recipient) })}
										onclick={() => choose(recipient)}
									>
										<UserPicture picture={recipient.avatar} size="xs" />
										<span>{label(recipient)}</span>
									</button>
								</li>
							{/each}
						</ul>
					{:else if searched}
						<p data-testid="new-message-none">{m.MESSAGING_NEW_NO_MATCH()}</p>
					{/if}
				{/if}
			</div>

			{#if chosen}
				{#key chosen.inbox_uid}
					<ContactForm
						inboxUid={chosen.inbox_uid}
						signedIn
						consent={false}
						title={null}
						framed={false}
						bind:body={draft}
						onsent={sent}
						oncancel={cancel}
					/>
				{/key}
			{:else}
				<p class="text-surface-700-200-token">{m.MESSAGING_COMPOSE_PICK_FIRST()}</p>
				<button type="button" class="btn min-h-11 px-4 variant-ghost-surface" onclick={() => cancel()}>
					{m.CANCEL()}
				</button>
			{/if}
		</div>
	{/if}
</Dialog>
