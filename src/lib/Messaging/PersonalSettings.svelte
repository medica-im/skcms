<script lang="ts">
	import * as m from '$msgs';
	import { saveDirectInbox } from '$src/messaging.remote.ts';
	import ReaderPrefs from './ReaderPrefs.svelte';
	import { sections } from './personalSettings.ts';
	import { originParts } from './senders.ts';
	import type { InboxSummary, PersonalInbox } from './types';

	let {
		direct,
		inboxes,
		onchanged
	}: {
		direct: PersonalInbox | null;
		inboxes: InboxSummary[];
		/** After direct messages are turned on or off: what is offered changes with them. */
		onchanged?: () => unknown;
	} = $props();

	const offered = $derived(sections(direct, inboxes));
	const nothing = $derived(!offered.direct && !offered.entries.length && !offered.site);

	let directEnabled = $derived(offered.direct?.enabled ?? false);
	let saving = $state(false);
	let failed = $state(false);
	// Disabled until hydrated: a click on the server-rendered box flips it and saves nothing.
	let hydrated = $state(false);
	$effect(() => {
		hydrated = true;
	});

	async function toggleDirect(event: Event & { currentTarget: HTMLInputElement }) {
		const before = directEnabled;
		directEnabled = event.currentTarget.checked;
		saving = true;
		failed = false;
		try {
			const outcome = await saveDirectInbox({ enabled: directEnabled });
			if (!outcome.success) throw new Error(String(outcome.status));
			await onchanged?.();
		} catch {
			directEnabled = before;
			failed = true;
		} finally {
			saving = false;
		}
	}

	const entryName = (summary: InboxSummary) =>
		originParts('entry', summary.entry ?? {}).parts.join(' · ') || m.MESSAGING_INBOX_KIND_ENTRY();
</script>

<div class="mx-auto max-w-2xl space-y-6" data-testid="personal-settings">
	<div class="space-y-2">
		<h2 class="text-lg font-semibold">{m.MESSAGING_SETTINGS_NOTIFY_TITLE()}</h2>
		<p class="text-surface-700-200-token">{m.MESSAGING_SETTINGS_NOTIFY_HELP()}</p>
	</div>

	{#if nothing}
		<p class="text-surface-700-200-token" data-testid="settings-nothing">{m.MESSAGING_SETTINGS_NOTHING()}</p>
	{/if}

	{#if offered.direct}
		<section class="card space-y-2 p-4" data-testid="settings-direct">
			<h3 class="text-lg font-semibold">{m.MESSAGING_DIRECT_TITLE()}</h3>
			<label class="flex min-h-11 items-center gap-3">
				<input
					class="checkbox"
					type="checkbox"
					checked={directEnabled}
					disabled={!hydrated || saving}
					onchange={toggleDirect}
					data-testid="direct-enabled"
				/>
				<span>{m.MESSAGING_DIRECT_ENABLED()}</span>
			</label>
			{#if failed}
				<p class="text-error-700-200-token" role="alert">{m.MESSAGING_SETTINGS_ERROR()}</p>
			{/if}
			{#if !directEnabled}
				<p class="text-surface-700-200-token" data-testid="direct-off-help">{m.MESSAGING_DIRECT_OFF_HELP()}</p>
			{:else if offered.direct.summary}
				<ReaderPrefs summary={offered.direct.summary} />
			{/if}
		</section>
	{/if}

	{#if offered.entries.length}
		<section class="card space-y-3 p-4" data-testid="settings-entries">
			<h3 class="text-lg font-semibold">{m.MESSAGING_SETTINGS_ENTRIES_TITLE()}</h3>
			{#each offered.entries as summary (summary.inbox.uid)}
				<div class="space-y-1 border-t border-surface-500/20 pt-3 first-of-type:border-t-0" data-testid="settings-entry">
					<h4 class="font-semibold">{entryName(summary)}</h4>
					<ReaderPrefs {summary} />
				</div>
			{/each}
		</section>
	{/if}

	{#if offered.site}
		<section class="card space-y-2 p-4" data-testid="settings-site">
			<h3 class="text-lg font-semibold">{m.MESSAGING_INBOX_KIND_SITE()}</h3>
			<ReaderPrefs summary={offered.site} />
		</section>
	{/if}
</div>
