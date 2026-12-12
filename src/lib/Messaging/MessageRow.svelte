<script lang="ts">
	import Fa from 'svelte-fa';
	import { faTriangleExclamation, faUserCheck } from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import { getLocale } from '$prgld/runtime.js';
	import { roleShortLabels } from '#lib/roles.ts';
	import { formatListDateTime } from '#lib/utils/dateTimeFormat.ts';
	import Receipt from './Receipt.svelte';
	import SeenBy from './SeenBy.svelte';
	import { author, originParts } from './senders';
	import type { Message } from './types';
	import { wide } from './wide.svelte';

	let {
		message,
		selected = false,
		sent = false,
		onselect
	}: { message: Message; selected?: boolean; sent?: boolean; onselect: (message: Message) => void } = $props();

	const sender = $derived(author(message));
	const unread = $derived(message.status === 'new');
	const origin = $derived(originParts(message.origin_kind, message.origin));
	const originText = $derived(
		origin.kind === 'entry'
			? m.MESSAGING_ORIGIN_ENTRY({ parts: origin.parts.join(' · ') })
			: origin.kind === 'user'
				? m.MESSAGING_ORIGIN_USER()
				: m.MESSAGING_ORIGIN_SITE({ site: origin.site })
	);
	const when = $derived(formatListDateTime(message.created_at, { locale: getLocale() }) ?? '');
</script>

{#snippet who()}
	{#if sent}
		<span class="min-w-0 font-semibold break-words text-surface-900-50-token"
			>{message.recipients?.length ? m.MESSAGING_SENT_TO({ name: message.recipients.join(', ') }) : originText}</span
		>
	{:else}
		{#if unread}
			<span class="h-2.5 w-2.5 shrink-0 rounded-full bg-primary-500" aria-hidden="true"></span>
			<span class="sr-only">{m.MESSAGING_STATUS_NEW()}</span>
		{/if}
		<span
			class="flex min-w-0 flex-wrap items-center gap-x-2 {sender.verified ? 'text-success-800-100-token' : 'text-warning-800-100-token'}"
			data-testid="sender-badge"
			data-verified={sender.verified}
		>
			<Fa icon={sender.verified ? faUserCheck : faTriangleExclamation} />
			<span class="break-words text-surface-900-50-token {unread ? 'font-bold' : 'font-semibold'}">
				{sender.name ?? m.MESSAGING_SENDER_NO_NAME()}
			</span>
			<span class="shrink-0">
				{sender.verified
					? sender.role
						? roleShortLabels[sender.role]
						: m.MESSAGING_SENDER_VERIFIED()
					: m.MESSAGING_SENDER_UNVERIFIED_SHORT()}
			</span>
		</span>
	{/if}
{/snippet}

{#snippet stamp()}
	{#if sent}
		<span class="text-surface-700-200-token"><Receipt {message} /></span>
	{:else}
		<time class="text-surface-700-200-token" datetime={message.created_at}>{when}</time>
	{/if}
{/snippet}

{#snippet preview()}
	<span class="line-clamp-1 min-w-0 {unread && !sent ? 'text-surface-900-50-token' : 'text-surface-700-200-token'}"
		>{message.body}</span
	>
{/snippet}

<button
	type="button"
	class="w-full min-h-11 border-l-4 px-4 py-3 text-left transition-colors {selected
		? 'border-primary-500 bg-primary-500/10'
		: 'border-transparent hover:bg-surface-500/10'}"
	onclick={() => onselect(message)}
	aria-current={selected ? 'true' : undefined}
	data-testid="message-row"
	data-status={message.status}
>
	{#if wide.current}
		<!-- One line per message, like a mail client: who, what it says, when. The name has room. -->
		<span class="grid grid-cols-[minmax(16rem,26rem)_minmax(0,1fr)_auto] items-center gap-4">
			<span class="flex min-w-0 items-center gap-2">{@render who()}</span>
			<span class="flex min-w-0 items-baseline gap-2">
				{#if !sent}
					<span class="shrink-0 text-surface-700-200-token" data-testid="message-origin">{originText}</span>
					<span aria-hidden="true">·</span>
				{/if}
				{@render preview()}
			</span>
			<span class="flex shrink-0 items-center gap-3">
				{#if !sent && message.shared}<SeenBy viewers={message.seen_by ?? []} />{/if}
				{@render stamp()}
			</span>
		</span>
	{:else}
		<span class="flex flex-col gap-1">
			<span class="flex items-center gap-2">
				<span class="flex min-w-0 flex-1 items-center gap-2">{@render who()}</span>
				<span class="shrink-0">{@render stamp()}</span>
			</span>
			{#if !sent}
				<span class="truncate text-surface-700-200-token" data-testid="message-origin">{originText}</span>
			{/if}
			<span class="flex items-center gap-2">
				<span class="flex min-w-0 flex-1">{@render preview()}</span>
				{#if !sent && message.shared}<SeenBy viewers={message.seen_by ?? []} />{/if}
			</span>
		</span>
	{/if}
</button>
