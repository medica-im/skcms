<script lang="ts">
	import * as m from '$msgs';
	import { setReaderPrefs } from '$src/messaging.remote.ts';
	import type { Inbox, InboxSummary } from './types';

	/** One reader's choices for one inbox: from their list of inboxes, or an entry's readers. */
	type Choices = Pick<InboxSummary, 'notify' | 'with_body'> & { inbox: Pick<Inbox, 'uid'> };

	let { summary }: { summary: Choices } = $props();

	let notify = $derived(summary.notify);
	let withBody = $derived(summary.with_body);
	let saving = $state(false);
	let failed = $state(false);
	// Disabled until hydrated: a click on the server-rendered box flips it and saves nothing.
	let hydrated = $state(false);
	$effect(() => {
		hydrated = true;
	});

	async function save(change: { notify: boolean } | { with_body: boolean }, undo: () => void) {
		saving = true;
		failed = false;
		try {
			const outcome = await setReaderPrefs({ uid: summary.inbox.uid, ...change });
			if (!outcome.success) throw new Error(String(outcome.status));
		} catch {
			undo();
			failed = true;
		} finally {
			saving = false;
		}
	}

	function toggleNotify(event: Event & { currentTarget: HTMLInputElement }) {
		const before = notify;
		notify = event.currentTarget.checked;
		save({ notify }, () => (notify = before));
	}

	function toggleBody(event: Event & { currentTarget: HTMLInputElement }) {
		const before = withBody;
		withBody = event.currentTarget.checked;
		save({ with_body: withBody }, () => (withBody = before));
	}
</script>

<div class="space-y-1">
	<label class="flex min-h-11 items-center gap-3">
		<input
			class="checkbox"
			type="checkbox"
			checked={notify}
			disabled={!hydrated || saving}
			onchange={toggleNotify}
			data-testid="notify-email"
		/>
		<span>{m.MESSAGING_SETTINGS_EMAIL()}</span>
	</label>
	{#if notify}
		<label class="flex min-h-11 items-center gap-3 pl-8">
			<input
				class="checkbox"
				type="checkbox"
				checked={withBody}
				disabled={!hydrated || saving}
				onchange={toggleBody}
				data-testid="notify-with-body"
			/>
			<span>{m.MESSAGING_NOTIFY_WITH_BODY()}</span>
		</label>
	{/if}
	{#if failed}
		<p class="text-error-700-200-token" role="alert">{m.MESSAGING_SETTINGS_ERROR()}</p>
	{/if}
</div>
