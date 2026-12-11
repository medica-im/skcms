<script lang="ts">
	import Fa from 'svelte-fa';
	import {
		faArchive,
		faCheck,
		faEnvelope,
		faPhone,
		faTrash,
		faTriangleExclamation,
		faBan
	} from '@fortawesome/free-solid-svg-icons';
	import { invalidateAll } from '$app/navigation';
	import * as m from '$msgs';
	import MessageBody from '#lib/Messaging/MessageBody.svelte';
	import MessageMeta from '#lib/Messaging/MessageMeta.svelte';
	import NewMessage from '#lib/Messaging/NewMessage.svelte';
	import { page } from '$app/state';
	import { author } from '#lib/Messaging/senders.ts';
	import type { Message, MessageStatus, OriginKind } from '#lib/Messaging/types.ts';
	import {
		deleteMessage,
		replyToMessage,
		reportSpam,
		setMessageStatus,
		setNotifyWithBody
	} from '$src/messaging.remote.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let selectedUid: string | null = $state(null);
	const selected = $derived(data.messages.find((message) => message.uid === selectedUid) ?? null);
	const unverified = $derived(selected ? !author(selected).verified : false);

	const statusWords: Record<MessageStatus, () => string> = {
		new: () => m.MESSAGING_STATUS_NEW(),
		read: () => m.MESSAGING_STATUS_READ(),
		answered: () => m.MESSAGING_STATUS_ANSWERED(),
		archived: () => m.MESSAGING_STATUS_ARCHIVED()
	};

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

	async function change(action: Promise<unknown>) {
		await action;
		await invalidateAll();
	}

	async function open(message: Message) {
		selectedUid = message.uid;
		if (message.status === 'new') await change(setMessageStatus({ uid: message.uid, status: 'read' }));
	}

	async function remove(message: Message) {
		if (!confirm(m.MESSAGING_DELETE_CONFIRM())) return;
		selectedUid = null;
		await change(deleteMessage({ uid: message.uid }));
	}

	async function spam(message: Message) {
		if (!confirm(m.MESSAGING_SPAM_CONFIRM())) return;
		selectedUid = null;
		await change(reportSpam({ uid: message.uid }));
	}

	let answer = $state('');
	let answering = $state(false);
	let answerResult: 'sent' | 'error' | null = $state(null);

	async function sendAnswer(event: SubmitEvent, message: Message) {
		event.preventDefault();
		answering = true;
		answerResult = null;
		try {
			const outcome = await replyToMessage({ uid: message.uid, body: answer });
			answerResult = outcome.success ? 'sent' : 'error';
			if (outcome.success) {
				answer = '';
				await invalidateAll();
			}
		} catch {
			answerResult = 'error';
		} finally {
			answering = false;
		}
	}

	const canWriteFirst = $derived(
		['staff', 'administrator', 'superuser'].includes(page.data?.user?.role)
	);

	const tabHref = (inbox: string, tab: string) => `?inbox=${inbox}&tab=${tab}`;
</script>

<svelte:head>
	<title>{m.MESSAGING_PAGE_TITLE()}</title>
</svelte:head>

<div class="mx-auto w-full max-w-7xl p-4 space-y-4">
	<h1 class="h1">{m.MESSAGING_PAGE_TITLE()}</h1>

	{#if canWriteFirst}
		<NewMessage />
	{/if}

	<h2 class="h2">{m.MESSAGING_INBOX_TITLE()}</h2>

	{#if !data.chosen}
		<p data-testid="no-inbox">{m.MESSAGING_INBOX_NONE()}</p>
	{:else}
		{#if data.inboxes.length > 1}
			<nav class="flex flex-wrap gap-2" aria-label={m.MESSAGING_TITLE()}>
				{#each data.inboxes as summary (summary.inbox.uid)}
					<a
						class="btn min-h-11 {summary.inbox.uid === data.chosen.inbox.uid
							? 'variant-filled-primary'
							: 'variant-ghost-surface'}"
						href={tabHref(summary.inbox.uid, 'messages')}
					>
						{kindWords[summary.inbox.kind]()}
						{#if summary.unread}<span class="font-semibold">({summary.unread})</span>{/if}
					</a>
				{/each}
			</nav>
		{/if}

		<div class="flex flex-wrap items-center gap-2">
			<a
				class="btn min-h-11 {data.quarantined ? 'variant-ghost-surface' : 'variant-filled-primary'}"
				href={tabHref(data.chosen.inbox.uid, 'messages')}
			>
				{m.MESSAGING_INBOX_TAB_MESSAGES()}
				{#if data.chosen.unread}<span class="font-semibold"
						>({m.MESSAGING_INBOX_UNREAD({ count: data.chosen.unread })})</span
					>{/if}
			</a>
			<a
				class="btn min-h-11 {data.quarantined ? 'variant-filled-primary' : 'variant-ghost-surface'}"
				href={tabHref(data.chosen.inbox.uid, 'quarantine')}
			>
				{m.MESSAGING_INBOX_TAB_QUARANTINE()}
			</a>
			<label class="flex min-h-11 items-center gap-2 md:ml-auto">
				<input
					class="checkbox"
					type="checkbox"
					checked={data.chosen.with_body}
					onchange={(event) =>
						change(
							setNotifyWithBody({
								uid: data.chosen!.inbox.uid,
								with_body: event.currentTarget.checked
							})
						)}
				/>
				<span>{m.MESSAGING_NOTIFY_WITH_BODY()}</span>
			</label>
		</div>

		<div class="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
			<ul class="space-y-2" data-testid="message-list">
				{#each data.messages as message (message.uid)}
					<li>
						<button
							type="button"
							class="card w-full p-3 text-left space-y-1 min-h-11 {message.uid === selectedUid
								? 'variant-ghost-primary'
								: 'variant-soft-surface'}"
							onclick={() => open(message)}
							data-testid="message-row"
							data-status={message.status}
						>
							<span class={message.status === 'new' ? 'block font-bold' : 'block'} data-testid="message-status"
								>{statusWords[message.status]()}</span
							>
							<MessageMeta {message} />
						</button>
					</li>
				{:else}
					<li data-testid="inbox-empty">{m.MESSAGING_INBOX_EMPTY()}</li>
				{/each}
			</ul>

			<section class="card p-4 space-y-4" aria-live="polite" data-testid="message-detail">
				{#if !selected}
					<p>{m.MESSAGING_INBOX_SELECT()}</p>
				{:else}
					<MessageMeta message={selected} full />

					{#if selected.quarantine_reason}
						<p class="flex items-start gap-2 variant-soft-warning card p-4" data-testid="quarantine-reason">
							<span class="mt-1" aria-hidden="true"><Fa icon={faTriangleExclamation} /></span>
							<span
								>{quarantineWords[selected.quarantine_reason]?.() ?? selected.quarantine_reason}</span
							>
						</p>
					{/if}

					{#if unverified}
						<div class="card variant-soft-warning p-4 flex items-start gap-2" data-testid="unverified-warning">
							<span class="mt-1" aria-hidden="true"><Fa icon={faTriangleExclamation} /></span>
							<p>{m.MESSAGING_UNVERIFIED_WARNING()}</p>
						</div>
					{/if}

					<MessageBody body={selected.body} links={selected.links} />

					<div class="flex flex-wrap gap-2">
						{#if selected.sender_email}
							<a class="btn min-h-11 variant-filled-primary" href={`mailto:${selected.sender_email}`}>
								<Fa icon={faEnvelope} />
								<span>{m.MESSAGING_ACTION_EMAIL()}</span>
							</a>
						{/if}
						{#if selected.sender_phone}
							<a class="btn min-h-11 variant-filled-primary" href={`tel:${selected.sender_phone}`}>
								<Fa icon={faPhone} />
								<span>{m.MESSAGING_ACTION_CALL()}</span>
							</a>
						{/if}
					</div>

					{#if selected.sender_user_uid}
						<form
							class="space-y-2"
							onsubmit={(event) => sendAnswer(event, selected)}
							data-testid="reply-form"
						>
							<label class="label">
								<span class="font-semibold">{m.MESSAGING_REPLY_TITLE()}</span>
								<textarea
									class="textarea min-h-32"
									rows="4"
									maxlength="5000"
									required
									aria-label={m.MESSAGING_REPLY_BODY()}
									bind:value={answer}
								></textarea>
							</label>
							<div class="flex flex-wrap items-center gap-3">
								<button
									type="submit"
									class="btn min-h-11 variant-filled-primary"
									disabled={answering || !answer.trim()}
								>
									{m.MESSAGING_REPLY_SEND()}
								</button>
								{#if answerResult === 'sent'}
									<span class="text-success-800-100-token" role="status">{m.MESSAGING_REPLY_SENT()}</span>
								{:else if answerResult === 'error'}
									<span class="text-error-700-200-token" role="alert">{m.MESSAGING_REPLY_ERROR()}</span>
								{/if}
							</div>
						</form>
					{/if}

					<div class="flex flex-wrap gap-2">
						<button
							type="button"
							class="btn min-h-11 variant-ghost-surface"
							onclick={() => change(setMessageStatus({ uid: selected.uid, status: 'answered' }))}
						>
							<Fa icon={faCheck} />
							<span>{m.MESSAGING_ACTION_MARK_ANSWERED()}</span>
						</button>
						<button
							type="button"
							class="btn min-h-11 variant-ghost-surface"
							onclick={() => change(setMessageStatus({ uid: selected.uid, status: 'archived' }))}
						>
							<Fa icon={faArchive} />
							<span>{m.MESSAGING_ACTION_ARCHIVE()}</span>
						</button>
						<button
							type="button"
							class="btn min-h-11 variant-ghost-error"
							onclick={() => spam(selected)}
						>
							<Fa icon={faBan} />
							<span>{m.MESSAGING_ACTION_SPAM()}</span>
						</button>
						<button
							type="button"
							class="btn min-h-11 variant-ghost-error"
							onclick={() => remove(selected)}
						>
							<Fa icon={faTrash} />
							<span>{m.MESSAGING_ACTION_DELETE()}</span>
						</button>
					</div>
				{/if}
			</section>
		</div>
	{/if}
</div>
