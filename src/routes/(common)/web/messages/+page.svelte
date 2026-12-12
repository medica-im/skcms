<script lang="ts">
	import Fa from 'svelte-fa';
	import {
		faArchive,
		faCheck,
		faEnvelope,
		faPhone,
		faTrash,
		faTriangleExclamation,
		faBan,
		faArrowLeft
	} from '@fortawesome/free-solid-svg-icons';
	import { untrack } from 'svelte';
	import { pushState, refreshAll } from '$app/navigation';
	import * as m from '$msgs';
	import MessageBody from '#lib/Messaging/MessageBody.svelte';
	import SenderBadge from '#lib/Messaging/SenderBadge.svelte';
	import Compose from '#lib/Messaging/Compose.svelte';
	import ReplyDialog from '#lib/Messaging/ReplyDialog.svelte';
	import MessageRow from '#lib/Messaging/MessageRow.svelte';
	import FolderDrawer from '#lib/Messaging/FolderDrawer.svelte';
	import Folders from '#lib/Messaging/Folders.svelte';
	import { folderTitle } from '#lib/Messaging/folderWords.ts';
	import { foldersFor, matches } from '#lib/Messaging/folders.ts';
	import Receipt from '#lib/Messaging/Receipt.svelte';
	import { wide } from '#lib/Messaging/wide.svelte.ts';
	import SeenBy from '#lib/Messaging/SeenBy.svelte';
	import { refreshUnread, unread } from '#lib/Messaging/unread.svelte.ts';
	import { page } from '$app/state';
	import { getLocale } from '$prgld/runtime.js';
	import { formatShortDateTime } from '#lib/utils/dateTimeFormat.ts';
	import { author, originParts } from '#lib/Messaging/senders.ts';
	import type { Message, OriginKind } from '#lib/Messaging/types.ts';
	import {
		deleteMessage,
		reportSpam,
		deleteSentMessage,
		markSeen,
		setMessageStatus,
		setNotifyWithBody
	} from '$src/messaging.remote.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let selectedUid: string | null = $state(null);
	const selected = $derived(data.messages.find((message) => message.uid === selectedUid) ?? null);
	const unverified = $derived(selected ? !author(selected).verified : false);

	const kindWords: Record<OriginKind, () => string> = {
		site: () => m.MESSAGING_INBOX_KIND_SITE(),
		entry: () => m.MESSAGING_INBOX_KIND_ENTRY(),
		user: () => m.MESSAGING_INBOX_KIND_USER()
	};

	const quarantineWords: Record<string, () => string> = {
		flagged_link: () => m.MESSAGING_QUARANTINE_FLAGGED_LINK(),
		disposable_email: () => m.MESSAGING_QUARANTINE_DISPOSABLE_EMAIL(),
		many_links: () => m.MESSAGING_QUARANTINE_MANY_LINKS()
	};

	// refreshAll, never invalidateAll: the latter resets page.state, which is what keeps a message open on a phone.
	async function change(action: Promise<unknown>) {
		await action;
		await refreshAll();
		await refreshUnread();
	}

	// On a phone the message takes the whole screen, and the back button returns to the list
	// instead of leaving the page. On a wide screen the list and the message share the screen.
	const showMessage = $derived(!!selected && (wide.current || !!page.state.reading));

	function backToList() {
		if (page.state.reading) history.back();
		else selectedUid = null;
	}

	async function open(message: Message) {
		selectedUid = message.uid;
		if (!wide.current && !page.state.reading) pushState('', { reading: true });
		// A reader opening it: their sight is recorded, the sender's marks turn, the count follows.
		if (!data.sent) await change(markSeen({ uid: message.uid }));
	}

	/** Where a message came from, in plain words: « Page contact », the entry, or a direct message. */
	const originWords = (message: Message) => {
		const origin = originParts(message.origin_kind, message.origin);
		return origin.kind === 'entry'
			? m.MESSAGING_ORIGIN_ENTRY({ parts: origin.parts.join(' · ') })
			: origin.kind === 'user'
				? m.MESSAGING_ORIGIN_USER()
				: m.MESSAGING_ORIGIN_SITE_SHORT();
	};

	async function removeSent(message: Message) {
		if (!confirm(m.MESSAGING_SENT_DELETE_CONFIRM())) return;
		backToList();
		selectedUid = null;
		await change(deleteSentMessage({ uid: message.uid }));
	}

	async function remove(message: Message) {
		if (!confirm(m.MESSAGING_DELETE_CONFIRM())) return;
		backToList();
		selectedUid = null;
		await change(deleteMessage({ uid: message.uid }));
	}

	async function spam(message: Message) {
		if (!confirm(m.MESSAGING_SPAM_CONFIRM())) return;
		backToList();
		selectedUid = null;
		await change(reportSpam({ uid: message.uid }));
	}

	// A message arrived, changed or was removed, here or elsewhere: the list is read again.
	// The open message stays open, since it is found by its uid.
	let seenVersion = unread.version;
	$effect(() => {
		const version = unread.version;
		if (version === seenVersion) return;
		seenVersion = version;
		untrack(() => refreshAll());
	});

	const canWriteFirst = $derived(
		['staff', 'administrator', 'superuser'].includes(page.data?.user?.role)
	);

	const shown = $derived(data.messages.filter((message) => matches(data.folder, message)));
	const folders = $derived(foldersFor(data.inboxes, { folder: data.folder, unwanted: data.unwanted }));

</script>

<svelte:head>
	<title>{m.MESSAGING_PAGE_TITLE()}</title>
</svelte:head>

<div class="mx-auto flex w-full max-w-7xl flex-col p-2 sm:p-4">
	<div
		class="card flex flex-col overflow-hidden md:h-[calc(100dvh-9rem)] md:min-h-[32rem]"
		data-testid="messaging-app"
	>
		<!-- Toolbar: the app's name, the boxes, and writing. -->
		<header class="flex flex-wrap items-center gap-3 border-b border-surface-500/20 px-4 py-2">
			<h1 class="text-xl font-semibold max-md:sr-only">{m.MESSAGING_PAGE_TITLE()}</h1>
			<!-- On a phone the folders are a drawer, and the toolbar says which one is read. -->
			<div class="min-w-0 md:hidden">
				<FolderDrawer {folders} title={folderTitle(data.folder, data.unwanted)} />
			</div>
			{#if canWriteFirst}
				<div class="ml-auto"><Compose /></div>
			{/if}
		</header>

		<div class="grid min-h-0 flex-1 md:grid-cols-[15rem_minmax(0,1fr)]">
			<aside class="overflow-y-auto border-surface-500/20 p-2 max-md:hidden md:border-r" data-testid="folder-column">
				<Folders {folders} />
			</aside>
			<div class="flex min-h-0 min-w-0 flex-col">
		{#if !data.inboxes.length && !data.sent && !data.settings}
			<p class="p-6 text-surface-700-200-token" data-testid="no-inbox">{m.MESSAGING_INBOX_NONE()}</p>
		{:else if data.settings}
			<div class="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6" data-testid="messaging-settings">
				<div class="mx-auto max-w-2xl space-y-4">
					<h2 class="text-lg font-semibold">{m.MESSAGING_SETTINGS_NOTIFY_TITLE()}</h2>
					<p class="text-surface-700-200-token">{m.MESSAGING_SETTINGS_NOTIFY_HELP()}</p>
					<ul class="divide-y divide-surface-500/20 rounded-container-token border border-surface-500/20">
						{#each data.inboxes as summary (summary.inbox.uid)}
							<li>
								<label class="flex min-h-11 items-center gap-3 px-4 py-3">
									<input
										class="checkbox"
										type="checkbox"
										checked={summary.with_body}
										onchange={(event) =>
											change(
												setNotifyWithBody({
													uid: summary.inbox.uid,
													with_body: event.currentTarget.checked
												})
											)}
									/>
									<span class="min-w-0">
										{#if data.inboxes.length > 1}
											<span class="block font-semibold">{kindWords[summary.inbox.kind]()}</span>
										{/if}
										<span class="block">{m.MESSAGING_NOTIFY_WITH_BODY()}</span>
									</span>
								</label>
							</li>
						{/each}
					</ul>
				</div>
			</div>
		{:else}
			<div class="grid min-h-0 flex-1 md:grid-rows-[minmax(11rem,40%)_minmax(0,1fr)]">
				<!-- The list. On a phone it gives way to the open message. -->
				<div
					class="flex min-h-0 flex-col border-surface-500/20 md:border-b {showMessage ? 'max-md:hidden' : ''}"
				>
					{#if data.unwanted}
						<p class="border-b border-surface-500/20 px-4 py-2 text-surface-700-200-token">
							{m.MESSAGING_QUARANTINE_HINT()}
						</p>
					{/if}
					<ul class="min-h-0 flex-1 divide-y divide-surface-500/20 overflow-y-auto" data-testid="message-list">
						{#each shown as message (message.uid)}
							<li>
								<MessageRow {message} sent={data.sent} selected={message.uid === selectedUid} onselect={open} />
							</li>
						{:else}
							<li class="p-6 text-surface-700-200-token" data-testid="inbox-empty">
								{data.sent ? m.MESSAGING_SENT_EMPTY() : m.MESSAGING_INBOX_EMPTY()}
							</li>
						{/each}
					</ul>
				</div>

				<!-- The open message. -->
				<section
					class="min-h-0 overflow-y-auto {showMessage || wide.current ? '' : 'max-md:hidden'}"
					aria-live="polite"
					data-testid="message-detail"
				>
					{#if !selected}
						<p class="grid h-full place-items-center p-6 text-surface-700-200-token">
							{shown.length ? m.MESSAGING_NO_SELECTION() : ''}
						</p>
					{:else}
						<div
							class="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-surface-500/20 bg-surface-100-800-token px-4 py-2"
						>
							<button
								type="button"
								class="btn min-h-11 min-w-11 px-3 md:hidden"
								aria-label={m.MESSAGING_BACK_TO_LIST()}
								onclick={backToList}
								data-testid="back-to-list"
							>
								<Fa icon={faArrowLeft} />
							</button>
							<div class="ml-auto">
								{#if data.sent}
									<button
										type="button"
										class="btn min-h-11 px-3 variant-ghost-error"
										title={m.MESSAGING_ACTION_DELETE()}
										onclick={() => removeSent(selected)}
									>
										<Fa icon={faTrash} />
										<span class="max-xl:sr-only">{m.MESSAGING_ACTION_DELETE()}</span>
									</button>
								{:else}
					<div class="flex flex-wrap gap-1">
									<button
										type="button"
										class="btn min-h-11 px-3 variant-ghost-surface"
										title={m.MESSAGING_ACTION_MARK_ANSWERED()}
										onclick={() => change(setMessageStatus({ uid: selected.uid, status: 'answered' }))}
									>
										<Fa icon={faCheck} />
										<span class="max-xl:sr-only">{m.MESSAGING_ACTION_MARK_ANSWERED()}</span>
									</button>
									<button
										type="button"
										class="btn min-h-11 px-3 variant-ghost-surface"
										title={m.MESSAGING_ACTION_ARCHIVE()}
										onclick={() => change(setMessageStatus({ uid: selected.uid, status: 'archived' }))}
									>
										<Fa icon={faArchive} />
										<span class="max-xl:sr-only">{m.MESSAGING_ACTION_ARCHIVE()}</span>
									</button>
									<button
										type="button"
										class="btn min-h-11 px-3 variant-ghost-error"
										title={m.MESSAGING_ACTION_SPAM()}
										onclick={() => spam(selected)}
									>
										<Fa icon={faBan} />
										<span class="max-xl:sr-only">{m.MESSAGING_ACTION_SPAM()}</span>
									</button>
									<button
										type="button"
										class="btn min-h-11 px-3 variant-ghost-error"
										title={m.MESSAGING_ACTION_DELETE()}
										onclick={() => remove(selected)}
									>
										<Fa icon={faTrash} />
										<span class="max-xl:sr-only">{m.MESSAGING_ACTION_DELETE()}</span>
									</button>
								</div>
								{/if}
							</div>
						</div>
						<div class="space-y-4 p-4">
							{#if data.sent}
								<!-- Where it went comes first: it is what the sender needs to see again. -->
								<h2 class="text-lg font-semibold break-words" data-testid="sent-to">
									{selected.recipients?.length
										? m.MESSAGING_SENT_TO({ name: selected.recipients.join(', ') })
										: originWords(selected)}
								</h2>
							{:else}
								<div class="flex flex-wrap items-center gap-x-3 gap-y-1" data-testid="message-meta">
									<SenderBadge message={selected} />
								</div>

								{#if selected.quarantine_reason}
									<p class="flex items-start gap-2 text-warning-800-100-token" data-testid="quarantine-reason">
										<span class="mt-1" aria-hidden="true"><Fa icon={faTriangleExclamation} /></span>
										<span>{quarantineWords[selected.quarantine_reason]?.() ?? selected.quarantine_reason}</span>
									</p>
								{/if}

								{#if unverified}
									<p class="flex items-start gap-2 text-warning-800-100-token" data-testid="unverified-warning">
										<span class="mt-1" aria-hidden="true"><Fa icon={faTriangleExclamation} /></span>
										<span>{m.MESSAGING_UNVERIFIED_WARNING()}</span>
									</p>
								{/if}
							{/if}

							<!-- The message is what the reader came for: first, and large. -->
							<div class="text-lg leading-relaxed" data-testid="message-text">
								<MessageBody body={selected.body} links={selected.links} />
							</div>

							{#if data.sent}
								<Receipt message={selected} full />
							{:else}
								<!-- Answering: the address is on the button, so nobody has to guess where it goes. -->
								{#if selected.sender_email || selected.sender_phone || selected.sender_user_uid}
									<div class="flex flex-wrap items-center gap-2">
										{#if selected.sender_user_uid}
											{#key selected.uid}
												<ReplyDialog
													uid={selected.uid}
													name={author(selected).name || m.MESSAGING_SENDER_NO_NAME()}
													body={selected.body}
													onreplied={async () => {
														await refreshAll();
														await refreshUnread();
													}}
												/>
											{/key}
										{/if}
										{#if selected.sender_email}
											<a
												class="btn min-h-11 gap-2 px-3 py-0 variant-filled-primary"
												href={`mailto:${selected.sender_email}`}
												data-testid="answer-by-email"
											>
												<Fa icon={faEnvelope} />
												<span class="break-all">{m.MESSAGING_ACTION_EMAIL_REPLY_TO({ email: selected.sender_email })}</span>
											</a>
										{/if}
										{#if selected.sender_phone}
											<a
												class="btn min-h-11 gap-2 px-3 py-0 variant-filled-primary"
												href={`tel:${selected.sender_phone}`}
												data-testid="answer-by-phone"
											>
												<Fa icon={faPhone} />
												<span>{m.MESSAGING_ACTION_CALL_NUMBER({ phone: selected.sender_phone })}</span>
											</a>
										{/if}
									</div>
								{/if}

								<!-- Where it came from and when, quietly and in plain words. -->
								<p class="text-surface-600-300-token" data-testid="message-origin">
									{m.MESSAGING_DETAIL_ORIGIN({ origin: originWords(selected) })} ·
									<time datetime={selected.created_at} data-testid="message-date"
										>{m.MESSAGING_DETAIL_RECEIVED({
											date: formatShortDateTime(selected.created_at, { locale: getLocale() }) ?? ''
										})}</time
									>
								</p>
								{#if selected.shared}<SeenBy viewers={selected.seen_by ?? []} full />{/if}
							{/if}
						</div>
					{/if}
				</section>
			</div>
		{/if}
			</div>
		</div>
	</div>
</div>
