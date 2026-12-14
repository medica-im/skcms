<script lang="ts">
	import { onMount } from 'svelte';
	import * as m from '$msgs';
	import { base } from '#lib/utils/base.ts';
	import MessagingLink from '#lib/Messaging/MessagingLink.svelte';
	import { unread } from '#lib/Messaging/unread.svelte.ts';
	import { summaryLines, type SummaryLine } from '#lib/Messaging/personalSettings.ts';
	import { APP_URL } from '#lib/utils/appUrl.ts';
	import type { InboxSummary, PersonalInbox } from '#lib/Messaging/types.ts';

	let lines: SummaryLine[] = $state([]);

	const words: Record<SummaryLine, () => string> = {
		direct_off: () => m.MESSAGING_SUMMARY_DIRECT_OFF(),
		email_off: () => m.MESSAGING_SUMMARY_EMAIL_OFF()
	};

	const get = async <T,>(path: string): Promise<T | null> => {
		try {
			const response = await fetch(`${APP_URL}/api/v2${path}`, { credentials: 'same-origin' });
			return response.ok ? await response.json() : null;
		} catch {
			return null;
		}
	};

	onMount(async () => {
		const direct = await get<PersonalInbox>('/me/direct-inbox');
		lines = summaryLines(direct, (await get<InboxSummary[]>('/me/inboxes')) ?? []);
	});
</script>

<div class="space-y-4" data-testid="messaging-card">
	<section class="card p-4 space-y-3">
		<MessagingLink />
		<p class="text-surface-700-200-token" data-testid="unread-line">
			{unread.count ? m.MESSAGING_UNREAD_SOME({ count: unread.count }) : m.MESSAGING_UNREAD_NONE()}
		</p>
		{#each lines as line (line)}
			<p class="font-semibold" data-testid="messaging-summary-{line.replace('_', '-')}">{words[line]()}</p>
		{/each}
		<a class="anchor inline-flex min-h-11 items-center" href="{base()}/web/messages?folder=settings" data-testid="messaging-settings-shortcut">
			{m.MESSAGING_SUMMARY_SETTINGS_LINK()}
		</a>
	</section>
</div>
