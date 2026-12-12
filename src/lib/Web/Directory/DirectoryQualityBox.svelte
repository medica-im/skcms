<script lang="ts">
	import { untrack } from 'svelte';
	import Fa from 'svelte-fa';
	import { faCheck } from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import type { DirectorySettings, QualityBox } from '#lib/interfaces/v2/directory.ts';
	import { setDirectoryQualityBox, type DirectoryUpdateResult } from '../../../directory.remote';

	let { directory }: { directory: DirectorySettings } = $props();

	type Level = Exclude<QualityBox, 'off'>;
	const LEVELS: [Level, () => string][] = [
		['superuser', () => m.DIRECTORIES_QUALITY_BOX_SUPERUSER()],
		['administrator', () => m.DIRECTORIES_QUALITY_BOX_ADMINISTRATOR()],
		['owner', () => m.DIRECTORIES_QUALITY_BOX_OWNER()]
	];

	// Local so a refused change can be put back: the box flips on click, before the server answers.
	// Unticked, the level stays chosen: ticking again gives it back. The narrowest is the start,
	// what the box did before it was a setting.
	let shown = $state(untrack(() => directory.quality_box !== 'off'));
	let level = $state<Level>(untrack(() => (directory.quality_box === 'off' ? 'superuser' : directory.quality_box)));
	let saved = untrack(() => ({ shown: directory.quality_box !== 'off', level }));
	let saving = $state(false);
	let result = $state<DirectoryUpdateResult | undefined>();
	// Disabled until hydrated: a click on the server-rendered checkbox flips it natively and no
	// change event reaches save() — shown changed, never saved.
	let hydrated = $state(false);
	$effect(() => {
		hydrated = true;
	});

	async function save() {
		saving = true;
		result = undefined;
		try {
			result = await setDirectoryQualityBox({ uid: directory.uid, quality_box: shown ? level : 'off' });
		} catch (e) {
			console.error('setDirectoryQualityBox failed', e);
			result = { success: false, status: 0 };
		} finally {
			if (result?.success) saved = { shown, level };
			else ({ shown, level } = saved);
			saving = false;
		}
	}
</script>

<div class="space-y-1" data-testid="quality-box-setting">
	<label class="flex min-h-11 items-center gap-3">
		<input class="checkbox" type="checkbox" bind:checked={shown} onchange={save} disabled={!hydrated || saving} />
		<span>{m.DIRECTORIES_QUALITY_BOX()}</span>
		{#if result?.success}
			<span class="badge-icon variant-filled-success"><Fa icon={faCheck} /></span>
		{/if}
	</label>
	<div class="flex flex-wrap items-center gap-2">
		<label for="quality-box-who-{directory.uid}" class={shown ? '' : 'opacity-60'}>{m.DIRECTORIES_QUALITY_BOX_WHO()}</label>
		<select
			id="quality-box-who-{directory.uid}"
			class="select min-h-11 w-auto {shown ? '' : 'opacity-60'}"
			bind:value={level}
			onchange={save}
			disabled={!hydrated || saving || !shown}
		>
			{#each LEVELS as [value, words] (value)}
				<option {value}>{words()}</option>
			{/each}
		</select>
	</div>
	{#if !shown}
		<p class="text-sm text-surface-600-300-token">{m.DIRECTORIES_QUALITY_BOX_HINT()}</p>
	{/if}
	{#if result && !result.success}
		<p class="text-sm text-error-700-200-token" role="alert">{m.DIRECTORIES_SAVE_FAILED()}</p>
	{/if}
</div>
