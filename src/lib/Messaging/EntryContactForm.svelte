<script lang="ts">
	import { onMount } from 'svelte';
	import Fa from 'svelte-fa';
	import { faEnvelope } from '@fortawesome/free-solid-svg-icons';
	import { page } from '$app/state';
	import * as m from '$msgs';
	import { APP_URL } from '#lib/utils/appUrl.ts';
	import { saveEntryInbox } from '$src/messaging.remote.ts';
	import FormDialog from './FormDialog.svelte';
	import ReaderPrefs from './ReaderPrefs.svelte';
	import type { Audience, ContactInbox, PersonalInbox } from './types';

	let { entryUid, editMode = false }: { entryUid: string; editMode?: boolean } = $props();

	let contact = $state<ContactInbox | null>(null);
	/** Set only for an owner: the backend answers 403 to anyone else. */
	let owned = $state<PersonalInbox | null>(null);
	let enabled = $state(false);
	let audience: Audience = $state('public');
	let saving = $state(false);
	let result: 'saved' | 'error' | null = $state(null);

	const audiences: [Audience, () => string][] = [
		['public', () => m.MESSAGING_AUDIENCE_PUBLIC()],
		['staff', () => m.MESSAGING_AUDIENCE_STAFF()]
	];

	// Administrators only is no longer offered: one stored that way reads as the team until saved.
	const chosen = (stored: Audience | undefined): Audience => (stored === 'staff' || stored === 'administrator' ? 'staff' : 'public');

	async function get<T>(path: string): Promise<T | null> {
		try {
			const response = await fetch(`${APP_URL}/api/v2${path}`, { credentials: 'same-origin' });
			return response.ok ? ((await response.json()) as T) : null;
		} catch {
			return null;
		}
	}

	async function refresh() {
		contact = await get<ContactInbox>(`/entries/${entryUid}/contact-inbox`);
		owned = page.data.session ? await get<PersonalInbox>(`/entries/${entryUid}/inbox`) : null;
		enabled = owned?.inbox?.enabled ?? false;
		audience = chosen(owned?.inbox?.audience);
	}

	onMount(refresh);

	/** The owner's own email choices for this entry, while its form is open. */
	const mine = $derived.by(() => {
		const inbox = owned?.inbox;
		const me = owned?.readers.find((reader) => reader.uid === page.data.user?.uid);
		return owned?.available && inbox?.enabled && me ? { inbox, notify: me.notify, with_body: me.with_body } : null;
	});

	const changed = $derived(
		(owned?.inbox?.enabled ?? false) !== enabled || chosen(owned?.inbox?.audience) !== audience
	);

	async function save(event: SubmitEvent) {
		event.preventDefault();
		saving = true;
		result = null;
		try {
			const outcome = await saveEntryInbox({ entry: entryUid, enabled, audience });
			result = outcome.success ? 'saved' : 'error';
			if (outcome.success) await refresh();
		} catch {
			result = 'error';
		} finally {
			saving = false;
		}
	}
</script>

{#if editMode && owned}
	<form class="card p-4 space-y-3 my-4" onsubmit={save} data-testid="entry-inbox-settings">
		<h4 class="h4">{m.MESSAGING_ENTRY_SETTINGS_TITLE()}</h4>
		{#if !owned.available}
			<p>{m.MESSAGING_ENTRY_NOT_OFFERED()}</p>
		{:else}
			<label class="flex min-h-11 items-center gap-3">
				<input class="checkbox" type="checkbox" bind:checked={enabled} data-testid="entry-form-enabled" />
				<span>{m.MESSAGING_ENTRY_SETTINGS_ENABLED()}</span>
			</label>
			<label class="label">
				<span class={enabled ? '' : 'opacity-60'}>{m.MESSAGING_SETTINGS_CONTACT_AUDIENCE()}</span>
				<select
					class="select min-h-11 {enabled ? '' : 'opacity-60'}"
					bind:value={audience}
					disabled={!enabled}
					aria-describedby="entry-audience-hint"
					data-testid="entry-audience"
				>
					{#each audiences as [value, words]}
						<option {value}>{words()}</option>
					{/each}
				</select>
			</label>
			{#if !enabled}
				<p class="text-surface-700-200-token" id="entry-audience-hint" data-testid="entry-audience-hint">
					{m.MESSAGING_ENTRY_AUDIENCE_HINT()}
				</p>
			{/if}
			<p class="text-surface-700-200-token">{m.MESSAGING_ENTRY_SETTINGS_PRIVATE()}</p>
			<div class="flex flex-wrap items-center gap-3">
				<button type="submit" class="btn min-h-11 variant-filled-primary" disabled={!changed || saving}>
					{m.MESSAGING_SETTINGS_SAVE()}
				</button>
				{#if result === 'saved'}
					<span class="text-success-800-100-token" role="status">{m.MESSAGING_SETTINGS_SAVED()}</span>
				{:else if result === 'error'}
					<span class="text-error-700-200-token" role="alert">{m.MESSAGING_SETTINGS_ERROR()}</span>
				{/if}
			</div>
		{/if}
	</form>
	{#if mine}
		<section class="card p-4 space-y-2 my-4" data-testid="entry-notify-settings">
			<h4 class="h4">{m.MESSAGING_SETTINGS_NOTIFY_TITLE()}</h4>
			<ReaderPrefs summary={mine} />
		</section>
	{/if}
{:else if contact?.open && contact.uid}
	<div class="my-4 space-y-3" data-testid="entry-contact">
		<FormDialog
			inboxUid={contact.uid}
			triggerLabel={m.MESSAGING_ENTRY_WRITE()}
			heading={m.MESSAGING_ENTRY_WRITE()}
			signedIn={!!page.data.session}
			retentionMonths={contact.retention_months}
		/>
	</div>
{/if}
