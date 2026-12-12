<script lang="ts">
	import { onMount } from 'svelte';
	import * as m from '$msgs';
	import { APP_URL } from '#lib/utils/appUrl.ts';
	import { saveDirectInbox } from '$src/messaging.remote.ts';
	import type { PersonalInbox } from './types';

	let mine: PersonalInbox | null = $state(null);
	let enabled = $state(true);
	let saving = $state(false);
	let result: 'saved' | 'error' | null = $state(null);

	async function refresh() {
		try {
			const response = await fetch(`${APP_URL}/api/v2/me/direct-inbox`, { credentials: 'same-origin' });
			mine = response.ok ? await response.json() : null;
		} catch {
			mine = null;
		}
		// Direct messages are opt out: a member who never chose accepts them.
		enabled = mine?.inbox?.enabled ?? true;
	}

	onMount(refresh);

	async function toggle(event: Event & { currentTarget: HTMLInputElement }) {
		enabled = event.currentTarget.checked;
		saving = true;
		result = null;
		try {
			const outcome = await saveDirectInbox({ enabled });
			result = outcome.success ? 'saved' : 'error';
			await refresh();
		} catch {
			result = 'error';
		} finally {
			saving = false;
		}
	}
</script>

{#if mine?.available}
	<section class="card p-4 space-y-3" data-testid="direct-inbox-settings">
		<h3 class="h3">{m.MESSAGING_DIRECT_TITLE()}</h3>
		<label class="flex min-h-11 items-center gap-3">
			<input class="checkbox" type="checkbox" checked={enabled} disabled={saving} onchange={toggle} />
			<span>{m.MESSAGING_DIRECT_ENABLED()}</span>
		</label>
		{#if result === 'saved'}
			<p class="text-success-800-100-token" role="status">{m.MESSAGING_SETTINGS_SAVED()}</p>
		{:else if result === 'error'}
			<p class="text-error-700-200-token" role="alert">{m.MESSAGING_SETTINGS_ERROR()}</p>
		{/if}
	</section>
{/if}
