<script lang="ts">
	import Fa from 'svelte-fa';
	import { faTriangleExclamation, faUserCheck } from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import { roleLabels } from '#lib/roles.ts';
	import { author } from './senders';
	import type { Message } from './types';

	let {
		message
	}: { message: Pick<Message, 'sender_user_uid' | 'sender_role' | 'sender_name'> } = $props();

	const sender = $derived(author(message));
	const name = $derived(sender.name ?? m.MESSAGING_SENDER_NO_NAME());
	const words = $derived(
		sender.verified
			? sender.role
				? roleLabels[sender.role]
				: m.MESSAGING_SENDER_VERIFIED()
			: m.MESSAGING_SENDER_UNVERIFIED()
	);
</script>

<span
	class="inline-flex min-h-11 items-center gap-2 rounded-token px-3 py-2 {sender.verified
		? 'variant-soft-success'
		: 'variant-soft-warning'}"
	data-testid="sender-badge"
	data-verified={sender.verified}
>
	<Fa icon={sender.verified ? faUserCheck : faTriangleExclamation} />
	<span class="font-semibold break-words">{name}</span>
	<span aria-hidden="true">·</span>
	<span>{words}</span>
</span>
