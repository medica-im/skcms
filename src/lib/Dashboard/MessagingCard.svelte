<script lang="ts">
	import * as m from '$msgs';
	import DirectInboxSettings from '#lib/Messaging/DirectInboxSettings.svelte';
	import MessagingLink from '#lib/Messaging/MessagingLink.svelte';
	import { unread } from '#lib/Messaging/unread.svelte.ts';
</script>

<div class="space-y-4" data-testid="messaging-card">
	<section class="card p-4 space-y-3">
		<MessagingLink />
		<p class="text-surface-700-200-token" data-testid="unread-line">
			{unread.count ? m.MESSAGING_UNREAD_SOME({ count: unread.count }) : m.MESSAGING_UNREAD_NONE()}
		</p>
	</section>
	<DirectInboxSettings />
</div>
