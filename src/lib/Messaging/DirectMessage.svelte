<script lang="ts">
	import { onMount } from 'svelte';
	import Fa from 'svelte-fa';
	import { faEnvelope } from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import { APP_URL } from '#lib/utils/appUrl.ts';
	import FormDialog from './FormDialog.svelte';
	import type { ContactInbox } from './types';

	let { userUid }: { userUid: string } = $props();

	let contact: ContactInbox | null = $state(null);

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
		<FormDialog
			inboxUid={contact.uid}
			triggerLabel={m.MESSAGING_DIRECT_WRITE()}
			heading={m.MESSAGING_DIRECT_WRITE()}
			signedIn
			consent={false}
		/>
	</div>
{/if}
