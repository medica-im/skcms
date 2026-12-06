<script lang="ts">
	import { page } from '$app/state';
	import Fa from 'svelte-fa';
	import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import { capitalizeFirstLetter } from '#lib/helpers/stringHelpers.ts';
	import { base } from '#lib/utils/base.ts';
	import DirectorySettingsPanel from '#lib/Web/Directory/DirectorySettingsPanel.svelte';
	import { getDirectorySettings } from '../../../../../directory.remote';

	// The argumentless list, then this one picked out: a query with an argument
	// loses it when a command refreshes the queries (see directory.remote.ts).
	const directories = $derived(await getDirectorySettings());
	const directory = $derived(directories?.find((d) => d.uid === page.params.uid));
</script>

<svelte:head>
	<title>
		{directory?.display_name ?? directory?.name ?? m.DIRECTORIES_TITLE()} - {capitalizeFirstLetter(
			page.data.organization?.formatted_name ?? ''
		)}
	</title>
</svelte:head>

<div class="mx-auto w-full max-w-4xl space-y-6 p-4 py-4 md:py-8">
	<a href="{base()}/web/directories" class="btn variant-ghost-surface min-h-11">
		<Fa icon={faArrowLeft} class="mr-2" />
		{m.DIRECTORIES_BACK()}
	</a>

	{#if directories === null}
		<p class="text-error-700-200-token" data-testid="directories-load-failed">{m.DIRECTORIES_LOAD_FAILED()}</p>
	{:else if !directory}
		<p class="text-surface-600-300-token" data-testid="directory-not-found">{m.DIRECTORIES_NOT_FOUND()}</p>
	{:else}
		<DirectorySettingsPanel {directory} />
	{/if}
</div>
