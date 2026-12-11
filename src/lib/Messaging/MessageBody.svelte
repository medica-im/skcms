<script lang="ts">
	import Fa from 'svelte-fa';
	import { faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import { neutralize } from './neutralize';
	import type { StoredLink } from './types';

	let { body, links = [] }: { body: string; links?: StoredLink[] } = $props();

	const segments = $derived(neutralize(body, links));
	const found = $derived(segments.filter((s) => s.type === 'link'));
	const anyFlagged = $derived(found.some((l) => l.flagged));
</script>

{#if found.length}
	<div
		class="card p-4 space-y-2 {anyFlagged ? 'variant-filled-error' : 'variant-soft-warning'}"
		role="alert"
		data-testid="link-warning"
		data-flagged={anyFlagged}
	>
		<p class="flex items-start gap-2">
			<span class="mt-1" aria-hidden="true"><Fa icon={faTriangleExclamation} /></span>
			<span>{anyFlagged ? m.MESSAGING_LINK_FLAGGED() : m.MESSAGING_LINKS_WARNING()}</span>
		</p>
	</div>
{/if}

<p class="whitespace-pre-wrap break-words" data-testid="message-body">
	{#each segments as segment}
		{#if segment.type === 'text'}{segment.text}{:else}<code
				class="rounded px-1 font-mono break-all {segment.flagged
					? 'bg-error-500 text-white'
					: 'bg-surface-200-700-token'}"
				data-testid="neutralized-link"
				data-flagged={segment.flagged}>{segment.text}</code
			>{#if segment.international}<span class="block text-error-700-200-token"
					>{m.MESSAGING_LINK_INTERNATIONAL({ host: segment.hostAscii })}</span
				>{/if}{/if}
	{/each}
</p>
