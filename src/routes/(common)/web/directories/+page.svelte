<script lang="ts">
	import { page } from '$app/state';
	import * as m from '$msgs';
	import { capitalizeFirstLetter } from '#lib/helpers/stringHelpers.ts';
	import { base } from '#lib/utils/base.ts';
	import { getDirectorySettings } from '../../../../directory.remote';

	/** This site's directories and their settings — superusers and administrators. */
	const directories = $derived(await getDirectorySettings());
</script>

<svelte:head>
	<title>
		{m.DIRECTORIES_TITLE()} - {capitalizeFirstLetter(page.data.organization?.formatted_name ?? '')}
	</title>
</svelte:head>

<div class="mx-auto w-full max-w-4xl space-y-6 p-4 py-4 md:py-8">
	<header class="space-y-2">
		<h1 class="h2">{m.DIRECTORIES_TITLE()}</h1>
		<p class="text-surface-600-300-token">{m.DIRECTORIES_INTRO()}</p>
	</header>

	{#if directories === null}
		<p class="text-error-700-200-token" data-testid="directories-load-failed">{m.DIRECTORIES_LOAD_FAILED()}</p>
	{:else if directories.length === 0}
		<p class="text-surface-600-300-token">{m.DIRECTORIES_EMPTY()}</p>
	{:else}
		<ul class="space-y-4">
			{#each directories as directory (directory.uid)}
				<li
					class="card p-4"
					data-testid="directory-item"
					data-directory={directory.name}
					data-main={directory.main}
				>
					<a
						href="{base()}/web/directories/{directory.uid}"
						class="unstyled flex min-h-11 flex-wrap items-center justify-between gap-2"
					>
						<span class="space-y-1">
							<span class="block h4 underline underline-offset-4">
								{directory.display_name ?? directory.name}
							</span>
							<span class="block text-surface-600-300-token">
								<code class="code">{directory.name}</code>
								{#if directory.owner}
									· {m.DIRECTORIES_OWNER({ label: directory.owner.label ?? directory.owner.uid })}
								{/if}
							</span>
						</span>
						{#if directory.main}
							<span class="badge variant-soft-primary text-base">{m.DIRECTORIES_MAIN_BADGE()}</span>
						{/if}
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</div>
