<script lang="ts">
	import { onMount } from 'svelte';
	import Fa from 'svelte-fa';
	import { faPenToSquare } from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import { APP_URL } from '#lib/utils/appUrl.ts';
	import ContactForm from './ContactForm.svelte';
	import type { Recipient } from './types';

	let recipients = $state<Recipient[]>([]);
	let retentionMonths = $state<number | null>(null);
	let loaded = $state(false);
	let query = $state('');
	let chosen = $state<Recipient | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function load(q: string) {
		try {
			const response = await fetch(`${APP_URL}/api/v2/direct-recipients?q=${encodeURIComponent(q)}`, {
				credentials: 'same-origin'
			});
			if (response.ok) {
				const found = await response.json();
				recipients = found.recipients;
				retentionMonths = found.retention_months;
			} else {
				recipients = [];
			}
		} catch {
			recipients = [];
		}
		loaded = true;
	}

	onMount(() => load(''));

	function search(value: string) {
		clearTimeout(timer);
		timer = setTimeout(() => load(value.trim()), 250);
	}

	const label = (recipient: Recipient) => recipient.name || m.MESSAGING_SENDER_NO_NAME();
</script>

<section class="card p-4 space-y-4" data-testid="new-message">
	<h2 class="h2">{m.MESSAGING_NEW_TITLE()}</h2>

	{#if chosen}
		<div class="flex flex-wrap items-center gap-3">
			<p class="font-semibold" data-testid="new-message-to">{m.MESSAGING_NEW_TO({ name: label(chosen) })}</p>
			<button type="button" class="btn min-h-11 variant-ghost-surface" onclick={() => (chosen = null)}>
				{m.MESSAGING_NEW_CHANGE()}
			</button>
		</div>
		{#key chosen.inbox_uid}
			<ContactForm inboxUid={chosen.inbox_uid} signedIn {retentionMonths} />
		{/key}
	{:else}
		<p>{m.MESSAGING_NEW_INTRO()}</p>
		<input
			class="input min-h-11"
			type="search"
			placeholder={m.MESSAGING_NEW_SEARCH()}
			aria-label={m.MESSAGING_NEW_SEARCH()}
			bind:value={query}
			oninput={() => search(query)}
		/>
		{#if loaded && !recipients.length}
			<p data-testid="new-message-none">
				{query.trim() ? m.MESSAGING_NEW_NO_MATCH() : m.MESSAGING_NEW_NONE()}
			</p>
		{/if}
		<ul class="space-y-1" data-testid="recipients">
			{#each recipients as recipient (recipient.user_uid)}
				<li>
					<button
						type="button"
						class="btn min-h-11 w-full justify-start variant-ghost-surface"
						onclick={() => (chosen = recipient)}
					>
						<Fa icon={faPenToSquare} />
						<span>{m.MESSAGING_NEW_CHOOSE({ name: label(recipient) })}</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</section>
