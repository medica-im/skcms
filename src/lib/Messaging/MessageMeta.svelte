<script lang="ts">
	import * as m from '$msgs';
	import { getLocale } from '$prgld/runtime.js';
	import { formatFullDateTime, formatListDateTime } from '#lib/utils/dateTimeFormat.ts';
	import SenderBadge from './SenderBadge.svelte';
	import { originParts } from './senders';
	import type { Message } from './types';

	let {
		message,
		full = false
	}: {
		message: Pick<
			Message,
			'origin_kind' | 'origin' | 'created_at' | 'sender_user_uid' | 'sender_role' | 'sender_name'
		>;
		/** The detail shows the exact moment; a list shows how long ago. */
		full?: boolean;
	} = $props();

	const origin = $derived(originParts(message.origin_kind, message.origin));
	const originText = $derived(
		origin.kind === 'entry'
			? m.MESSAGING_ORIGIN_ENTRY({ parts: origin.parts.join(' · ') })
			: origin.kind === 'user'
				? m.MESSAGING_ORIGIN_USER()
				: m.MESSAGING_ORIGIN_SITE({ site: origin.site })
	);
	const when = $derived(
		(full
			? formatFullDateTime(message.created_at, getLocale())
			: formatListDateTime(message.created_at, { locale: getLocale() })) ?? ''
	);
</script>

<div class="flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="message-meta">
	<SenderBadge {message} />
	<span data-testid="message-origin">{originText}</span>
	<time datetime={message.created_at} data-testid="message-date">{when}</time>
</div>
