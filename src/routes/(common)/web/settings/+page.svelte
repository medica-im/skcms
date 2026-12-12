<script lang="ts">
	import Fa from 'svelte-fa';
	import { faPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
	import { invalidateAll } from '$app/navigation';
	import * as m from '$msgs';
	import { APP_URL } from '#lib/utils/appUrl.ts';
	import { roleLabels } from '#lib/roles.ts';
	import { getLocale } from '$prgld/runtime.js';
	import { formatFullDateTime } from '#lib/utils/dateTimeFormat.ts';
	import { originParts } from '#lib/Messaging/senders.ts';
	import type { Audience, Member, MessageStatus, OriginKind } from '#lib/Messaging/types.ts';
	import { saveMessagingSettings } from '$src/messaging.remote.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const inbox = $derived(data.messaging.contact_inbox);
	let enabled = $derived(inbox.enabled);
	// Administrators only is no longer offered: one stored that way reads as the team until saved.
	let audience: Audience = $derived(inbox.audience === 'public' ? 'public' : 'staff');
	let retention = $derived(data.messaging.settings.retention_months);
	let entryForms = $derived(data.messaging.settings.entry_forms);
	let userInbox = $derived(data.messaging.settings.user_inbox);
	let readers: Member[] = $derived(data.messaging.readers.map(({ uid, email, name }) => ({ uid, email, name })));

	let query = $state('');
	let found: Member[] = $state([]);
	let timer: ReturnType<typeof setTimeout> | undefined;
	let saving = $state(false);
	let result: 'saved' | 'error' | null = $state(null);

	const sameReaders = $derived(
		readers.map((r) => r.uid).sort().join() ===
			data.messaging.readers.map((r) => r.uid).sort().join()
	);
	const changed = $derived(
		enabled !== inbox.enabled ||
			audience !== inbox.audience ||
			retention !== data.messaging.settings.retention_months ||
			entryForms !== data.messaging.settings.entry_forms ||
			userInbox !== data.messaging.settings.user_inbox ||
			!sameReaders
	);

	const audiences: [Audience, () => string][] = [
		['public', () => m.MESSAGING_AUDIENCE_PUBLIC()],
		['staff', () => m.MESSAGING_AUDIENCE_STAFF()]
	];

	const statusWords: Record<MessageStatus, () => string> = {
		new: () => m.MESSAGING_STATUS_NEW(),
		read: () => m.MESSAGING_STATUS_READ(),
		answered: () => m.MESSAGING_STATUS_ANSWERED(),
		archived: () => m.MESSAGING_STATUS_ARCHIVED()
	};

	const label = (member: Member) => member.name || member.email || member.uid;

	function search(value: string) {
		clearTimeout(timer);
		if (!value.trim()) {
			found = [];
			return;
		}
		timer = setTimeout(async () => {
			const response = await fetch(`${APP_URL}/api/v2/site-members?q=${encodeURIComponent(value)}`, {
				credentials: 'same-origin'
			});
			found = response.ok ? await response.json() : [];
		}, 250);
	}

	const add = (member: Member) => {
		if (!readers.some((r) => r.uid === member.uid)) readers = [...readers, member];
		query = '';
		found = [];
	};

	const remove = (member: Member) => (readers = readers.filter((r) => r.uid !== member.uid));

	async function save(event: SubmitEvent) {
		event.preventDefault();
		saving = true;
		result = null;
		try {
			const outcome = await saveMessagingSettings({
				retention_months: retention,
				entry_forms: entryForms,
				user_inbox: userInbox,
				contact_enabled: enabled,
				contact_audience: audience,
				contact_readers: readers.map((r) => r.uid)
			});
			result = outcome.success ? 'saved' : 'error';
			if (outcome.success) await invalidateAll();
		} catch {
			result = 'error';
		} finally {
			saving = false;
		}
	}

	const originText = (kind: OriginKind, origin: Parameters<typeof originParts>[1]) => {
		const parts = originParts(kind, origin);
		return parts.kind === 'entry'
			? m.MESSAGING_ORIGIN_ENTRY({ parts: parts.parts.join(' · ') })
			: parts.kind === 'user'
				? m.MESSAGING_ORIGIN_USER()
				: m.MESSAGING_ORIGIN_SITE({ site: parts.site });
	};
</script>

<svelte:head>
	<title>{m.MESSAGING_SETTINGS_TITLE()}</title>
</svelte:head>

<div class="mx-auto w-full max-w-4xl p-4 space-y-8">
	<h1 class="h1">{m.MESSAGING_SETTINGS_TITLE()}</h1>
	<p class="card variant-soft-surface p-4" data-testid="admin-note">{m.MESSAGING_SETTINGS_ADMIN_NOTE()}</p>

	<form class="card p-4 space-y-6" onsubmit={save} data-testid="messaging-settings">
		<label class="flex min-h-11 items-center gap-3">
			<input class="checkbox" type="checkbox" bind:checked={enabled} />
			<span>{m.MESSAGING_SETTINGS_CONTACT_ENABLED()}</span>
		</label>

		<label class="label">
			<span>{m.MESSAGING_SETTINGS_CONTACT_AUDIENCE()}</span>
			<select class="select min-h-11 {enabled ? '' : 'opacity-60'}" bind:value={audience} disabled={!enabled}>
				{#each audiences as [value, words]}
					<option {value}>{words()}</option>
				{/each}
			</select>
		</label>

		<label class="flex min-h-11 items-center gap-3">
			<input class="checkbox" type="checkbox" bind:checked={entryForms} />
			<span>{m.MESSAGING_SETTINGS_ENTRY_FORMS()}</span>
		</label>

		<label class="flex min-h-11 items-center gap-3">
			<input class="checkbox" type="checkbox" bind:checked={userInbox} />
			<span>{m.MESSAGING_SETTINGS_USER_INBOX()}</span>
		</label>

		<label class="label">
			<span>{m.MESSAGING_SETTINGS_RETENTION()}</span>
			<input class="input min-h-11 w-32" type="number" min="1" max="60" bind:value={retention} />
		</label>

		<fieldset class="space-y-3">
			<legend class="font-semibold">{m.MESSAGING_SETTINGS_READERS()}</legend>

			{#if readers.length}
				<ul class="flex flex-wrap gap-2" data-testid="readers">
					{#each readers as reader (reader.uid)}
						<li class="chip variant-soft-primary min-h-11 gap-2 px-3 text-base">
							<span>{label(reader)}</span>
							<button
								type="button"
								class="min-h-11 min-w-11"
								aria-label={m.MESSAGING_SETTINGS_REMOVE_READER({ name: label(reader) })}
								onclick={() => remove(reader)}
							>
								<Fa icon={faXmark} />
							</button>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-warning-700-200-token" data-testid="no-readers">{m.MESSAGING_SETTINGS_NO_READERS()}</p>
			{/if}

			<input
				class="input min-h-11"
				type="search"
				placeholder={m.MESSAGING_SETTINGS_SEARCH()}
				aria-label={m.MESSAGING_SETTINGS_SEARCH()}
				bind:value={query}
				oninput={() => search(query)}
			/>
			{#if found.length}
				<ul class="space-y-1" data-testid="member-results">
					{#each found as member (member.uid)}
						<li>
							<button
								type="button"
								class="btn min-h-11 w-full justify-start variant-ghost-surface"
								aria-label={m.MESSAGING_SETTINGS_ADD_READER({ name: label(member) })}
								onclick={() => add(member)}
							>
								<Fa icon={faPlus} />
								<span>{label(member)}</span>
								{#if member.name && member.email}<span class="text-surface-700-200-token">{member.email}</span>{/if}
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</fieldset>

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
	</form>

	<section class="space-y-3" data-testid="messaging-activity">
		<h2 class="h2">{m.MESSAGING_METADATA_TITLE()}</h2>
		{#if data.activity.length}
			<div class="table-container">
				<table class="table table-hover">
					<thead>
						<tr>
							<th>{m.MESSAGING_METADATA_COL_DATE()}</th>
							<th>{m.MESSAGING_METADATA_COL_ORIGIN()}</th>
							<th>{m.MESSAGING_METADATA_COL_SENDER()}</th>
							<th>{m.MESSAGING_METADATA_COL_STATUS()}</th>
							<th>{m.MESSAGING_METADATA_COL_LINKS()}</th>
						</tr>
					</thead>
					<tbody>
						{#each data.activity as row (row.uid)}
							<tr>
								<td><time datetime={row.created_at}>{formatFullDateTime(row.created_at, getLocale())}</time></td>
								<td>{originText(row.origin_kind, row.origin)}</td>
								<td>
									{row.signed_in
										? `${m.MESSAGING_METADATA_SIGNED_IN()}${row.sender_role ? ` · ${roleLabels[row.sender_role]}` : ''}`
										: m.MESSAGING_METADATA_SIGNED_OUT()}
								</td>
								<td>
									{row.quarantine_reason ? m.MESSAGING_INBOX_TAB_QUARANTINE() : statusWords[row.status]()}
								</td>
								<td>{row.link_count}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p>{m.MESSAGING_METADATA_EMPTY()}</p>
		{/if}
	</section>
</div>
