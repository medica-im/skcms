<script lang="ts">
	import { untrack } from 'svelte';
	import Fa from 'svelte-fa';
	import { faCheck } from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import type { DirectorySettings } from '#lib/interfaces/v2/directory.ts';
	import { setTitle, type DirectoryUpdateResult } from '../../../directory.remote';

	let { directory }: { directory: DirectorySettings } = $props();

	// What the page shows: the title, else the display name it falls back to.
	const effective = (title: string | null) => title || directory.display_name || '';

	// What the page shows now; the field is what is typed.
	let saved = $state(untrack(() => effective(directory.title)));
	let typed = $state(untrack(() => effective(directory.title)));
	let saving = $state(false);
	let result = $state<DirectoryUpdateResult | undefined>();
	// Disabled until hydrated: a submit before that reloads the page.
	let hydrated = $state(false);
	$effect(() => {
		hydrated = true;
	});

	const changed = $derived(typed.trim() !== saved);

	async function send(title: string): Promise<DirectoryUpdateResult> {
		saving = true;
		try {
			return await setTitle({ uid: directory.uid, title });
		} catch (e) {
			console.error('setTitle failed', e);
			return { success: false, status: 0 };
		} finally {
			saving = false;
		}
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		const wanted = typed.trim();
		result = undefined;
		result = await send(wanted);
		if (result.success) {
			saved = effective(wanted);
			typed = saved;
		}
	}
</script>

<form class="space-y-2" onsubmit={save}>
	<label class="label" for="title-{directory.uid}">
		<span class="font-semibold">{m.DIRECTORIES_TITLE_FIELD()}</span>
	</label>
	<p class="text-surface-600-300-token">{m.DIRECTORIES_TITLE_HINT()}</p>
	<div class="flex flex-wrap items-center gap-2">
		<input
			id="title-{directory.uid}"
			class="input min-h-11 max-w-md flex-1"
			type="text"
			maxlength="120"
			bind:value={typed}
			disabled={!hydrated || saving}
		/>
		<button
			type="submit"
			class="btn variant-filled-primary min-h-11"
			disabled={!hydrated || saving || !changed}
		>
			{m.DIRECTORIES_TITLE_SAVE()}
		</button>
		{#if result?.success}
			<span class="badge-icon variant-filled-success" data-testid="title-saved"
				><Fa icon={faCheck} /></span
			>
		{/if}
	</div>
	{#if result && !result.success}
		<p class="text-error-700-200-token" role="alert">{m.DIRECTORIES_SAVE_FAILED()}</p>
	{/if}
</form>
