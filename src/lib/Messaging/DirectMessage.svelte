<script lang="ts">
	import { onMount } from 'svelte';
	import Fa from 'svelte-fa';
	import { faEnvelope } from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import { APP_URL } from '#lib/utils/appUrl.ts';
	import ContactForm from './ContactForm.svelte';
	import type { ContactInbox } from './types';

	let { userUid }: { userUid: string } = $props();

	let contact: ContactInbox | null = $state(null);
	let writing = $state(false);

	onMount(async () => {
		try {
			const response = await fetch(`${APP_URL}/api/v2/users/${userUid}/contact-inbox`, {
				credentials: 'same-origin'
			});
			contact = response.ok ? await response.json() : null;
		} catch {
			contact = null;
		}
	});
</script>

{#if contact?.open && contact.uid}
	<div class="space-y-3" data-testid="direct-message">
		{#if writing}
			<ContactForm inboxUid={contact.uid} signedIn retentionMonths={contact.retention_months} />
		{:else}
			<button type="button" class="btn min-h-11 variant-filled-primary" onclick={() => (writing = true)}>
				<Fa icon={faEnvelope} />
				<span>{m.MESSAGING_DIRECT_WRITE()}</span>
			</button>
		{/if}
	</div>
{/if}
