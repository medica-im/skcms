<script lang="ts">
	import * as m from '$msgs';
	import Fa from 'svelte-fa';
	import { faCheck, faPenToSquare } from '@fortawesome/free-solid-svg-icons';
	import { invalidate } from '$app/navigation';
	import Dialog from '#lib/Web/Dialog.svelte';
	import { patchCommand } from '../../../entry.remote';

	/**
	 * A pen and its dialog to say whether the entry is free and whether it is anonymous. Each is
	 * yes, no, or not stated: the backend stores not stated as null, which means unknown, never
	 * "no". Saves only what changed, through the entry's PATCH (the backend's rule decides who may).
	 */
	let {
		free,
		anonymous_care,
		entryUid
	}: { free: boolean | null | undefined; anonymous_care: boolean | null | undefined; entryUid: string } = $props();

	type Answer = 'yes' | 'no' | 'unknown';
	const answerOf = (value: boolean | null | undefined): Answer => (value === true ? 'yes' : value === false ? 'no' : 'unknown');
	const valueOf = (answer: Answer): boolean | null => (answer === 'yes' ? true : answer === 'no' ? false : null);
	const ANSWERS: { answer: Answer; label: () => string }[] = [
		{ answer: 'yes', label: m.ENTRY_ACCESS_YES },
		{ answer: 'unknown', label: m.ENTRY_ACCESS_UNKNOWN },
		{ answer: 'no', label: m.ENTRY_ACCESS_NO }
	];

	let dialog: HTMLDialogElement | undefined = $state();
	let freeAnswer: Answer = $state('unknown');
	let anonymousAnswer: Answer = $state('unknown');
	let busy = $state(false);
	let saved = $state(false);
	let refusal: string | undefined = $state();

	const changes = $derived({
		...(freeAnswer !== answerOf(free) ? { free: valueOf(freeAnswer) } : {}),
		...(anonymousAnswer !== answerOf(anonymous_care) ? { anonymous_care: valueOf(anonymousAnswer) } : {})
	});
	const canSave = $derived(!busy && Object.keys(changes).length > 0);

	function open() {
		freeAnswer = answerOf(free);
		anonymousAnswer = answerOf(anonymous_care);
		saved = false;
		refusal = undefined;
		dialog?.showModal();
	}

	async function save() {
		if (!canSave) return;
		busy = true;
		refusal = undefined;
		try {
			const result = await patchCommand({ entry: entryUid, ...changes });
			if (result.success) {
				saved = true;
				await invalidate('entry:now');
				dialog?.close();
			} else {
				refusal = result.status === 403 ? m.ENTRY_DESCRIPTION_ERROR_NOT_ALLOWED() : m.ENTRY_DESCRIPTION_ERROR_FAILED();
			}
		} catch {
			refusal = m.ENTRY_DESCRIPTION_ERROR_FAILED();
		} finally {
			busy = false;
		}
	}
</script>

<button
	type="button"
	class="btn-icon variant-ghost-surface min-h-11 min-w-11"
	title={m.ENTRY_ACCESS_EDIT()}
	aria-label={m.ENTRY_ACCESS_EDIT()}
	data-testid="entry-access-edit"
	onclick={open}><Fa icon={faPenToSquare} /></button
>

<Dialog bind:dialog classProp="w-[90vw] sm:w-[32rem]">
	<div class="p-6 space-y-4 text-base" data-testid="entry-access-dialog">
		<h2 class="h3">{m.ENTRY_ACCESS_TITLE()}</h2>
		{#each [{ fact: m.DIRECTORY_FACET_FREE(), name: 'free' }, { fact: m.DIRECTORY_FACET_ANONYMOUS(), name: 'anonymous_care' }] as row (row.name)}
			<fieldset class="space-y-1">
				<legend class="font-semibold">{row.fact}</legend>
				<div class="flex flex-wrap gap-2">
					{#each ANSWERS as { answer, label } (answer)}
						<label class="flex items-center gap-3 min-h-11 px-2 rounded-token cursor-pointer">
							{#if row.name === 'free'}
								<input class="radio" type="radio" name={row.name} value={answer} bind:group={freeAnswer} />
							{:else}
								<input class="radio" type="radio" name={row.name} value={answer} bind:group={anonymousAnswer} />
							{/if}
							<span>{label()}</span>
						</label>
					{/each}
				</div>
			</fieldset>
		{/each}
		{#if refusal}
			<p class="text-error-700-200-token" data-testid="entry-access-refusal">{refusal}</p>
		{/if}
		<div class="flex flex-wrap items-center justify-end gap-2">
			{#if saved}
				<span class="badge-icon variant-filled-success"><Fa icon={faCheck} /></span>
				<span>{m.ENTRY_ACCESS_SAVED()}</span>
			{/if}
			<button type="button" class="btn min-h-11 variant-ringed-surface text-surface-900-50-token" onclick={() => dialog?.close()} disabled={busy}>
				{m.CANCEL()}
			</button>
			<button type="button" class="btn min-h-11 variant-filled-primary" disabled={!canSave} onclick={save} data-testid="entry-access-save">
				{m.ENTRY_ACCESS_SAVE()}
			</button>
		</div>
	</div>
</Dialog>
