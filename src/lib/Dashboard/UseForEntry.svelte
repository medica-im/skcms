<script lang="ts">
	import { invalidate } from '$app/navigation';
	import * as m from '$msgs';
	import { useMyPictureForEntry } from '$src/profile.remote.ts';

	let { entries }: { entries: { uid: string; name: string }[] } = $props();

	let results: Record<string, 'working' | 'done' | 'error'> = $state({});

	async function use(uid: string) {
		results[uid] = 'working';
		try {
			const outcome = await useMyPictureForEntry({ entry: uid });
			results[uid] = outcome.success ? 'done' : 'error';
			if (outcome.success) {
				invalidate('app:entries');
				invalidate('entry:now');
			}
		} catch {
			results[uid] = 'error';
		}
	}
</script>

{#if entries.length}
	<div class="space-y-2" data-testid="use-for-entry">
		<p class="font-semibold">{m.DASHBOARD_ENTRY_PHOTO_TITLE()}</p>
		<ul class="space-y-2">
			{#each entries as entry (entry.uid)}
				<li class="flex flex-wrap items-center gap-3">
					<button
						type="button"
						class="btn min-h-11 variant-ghost-primary"
						disabled={results[entry.uid] === 'working'}
						onclick={() => use(entry.uid)}
					>
						{m.DASHBOARD_ENTRY_PHOTO_BUTTON({ name: entry.name })}
					</button>
					{#if results[entry.uid] === 'done'}
						<span class="text-success-800-100-token" role="status">{m.DASHBOARD_ENTRY_PHOTO_DONE()}</span>
					{:else if results[entry.uid] === 'error'}
						<span class="text-error-700-200-token" role="alert">{m.DASHBOARD_ENTRY_PHOTO_ERROR()}</span>
					{/if}
				</li>
			{/each}
		</ul>
	</div>
{/if}
