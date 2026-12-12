<script lang="ts">
	import Fa from 'svelte-fa';
	import { faCheck, faCheckDouble } from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import { getLocale } from '$prgld/runtime.js';
	import { formatListDateTime, formatShortDateTime } from '#lib/utils/dateTimeFormat.ts';
	import { receiptOf, type ReceiptState } from './receipt';

	let {
		message,
		full = false
	}: {
		message: { created_at: string; delivered_at?: string | null; read_at?: string | null };
		/** In the detail: the latest step on a quiet line, with a short date; in a row, a relative one. */
		full?: boolean;
	} = $props();

	const words: Record<ReceiptState, () => string> = {
		sent: () => m.MESSAGING_RECEIPT_SENT(),
		delivered: () => m.MESSAGING_RECEIPT_DELIVERED(),
		read: () => m.MESSAGING_RECEIPT_READ()
	};
	const wordsOn: Record<ReceiptState, (p: { date: string }) => string> = {
		sent: (p) => m.MESSAGING_RECEIPT_SENT_ON(p),
		delivered: (p) => m.MESSAGING_RECEIPT_DELIVERED_ON(p),
		read: (p) => m.MESSAGING_RECEIPT_READ_ON(p)
	};
	// Grey for sent and delivered, the primary colour once read: never colour alone, the words say it too.
	const colour = (state: ReceiptState) => (state === 'read' ? 'text-primary-500' : 'text-surface-600-300-token');
	const icon = (state: ReceiptState) => (state === 'sent' ? faCheck : faCheckDouble);

	const latest = $derived(receiptOf(message));
	const locale = getLocale();
</script>

{#if full}
	<p class="flex items-center gap-1.5 text-surface-600-300-token" data-testid="receipt" data-state={latest.state}>
		<span class={colour(latest.state)}><Fa icon={icon(latest.state)} /></span>
		<time datetime={latest.at}
			>{wordsOn[latest.state]({ date: formatShortDateTime(latest.at, { locale }) ?? '' })}</time
		>
	</p>
{:else}
	<span class="inline-flex items-center gap-1" data-testid="receipt" data-state={latest.state}>
		<span class={colour(latest.state)}><Fa icon={icon(latest.state)} /></span>
		<time datetime={latest.at}
			>{words[latest.state]()} {formatListDateTime(latest.at, { locale })?.toLowerCase() ?? ''}</time
		>
	</span>
{/if}
