<script lang="ts">
	import * as m from '$msgs';
	import { getLocale } from '$prgld/runtime.js';
	import { formatFullDateTime } from '#lib/utils/dateTimeFormat.ts';
	import UserPicture from '#lib/User/UserPicture.svelte';
	import type { Viewer } from './types';

	let { viewers, full = false }: { viewers: Viewer[]; full?: boolean } = $props();

	const MAX = 5;
	const locale = getLocale();
	const initials = (name: string | null) =>
		(name ?? '?')
			.split(/\s+/)
			.map((part) => part[0])
			.slice(0, 2)
			.join('')
			.toUpperCase();
	const label = $derived(
		viewers.length
			? m.MESSAGING_SEEN_BY({ names: viewers.map((v) => v.name ?? '?').join(', ') })
			: m.MESSAGING_SEEN_BY_NONE()
	);
</script>

{#if full}
	<p class="text-surface-700-200-token" data-testid="seen-by">
		{#if viewers.length}
			{m.MESSAGING_SEEN_BY({
				names: viewers
					.map((v) => m.MESSAGING_SEEN_BY_ONE({ name: v.name ?? '?', date: formatFullDateTime(v.seen_at, locale) ?? '' }))
					.join(' · ')
			})}
		{:else}
			{m.MESSAGING_SEEN_BY_NONE()}
		{/if}
	</p>
{:else if viewers.length}
	<span class="inline-flex items-center -space-x-1.5" role="img" aria-label={label} title={label} data-testid="seen-by">
		{#each viewers.slice(0, MAX) as viewer (viewer.user_uid)}
			{#if viewer.avatar}
				<span class="rounded-full ring-2 ring-surface-100-800-token"><UserPicture picture={viewer.avatar} size="xs" /></span>
			{:else}
				<span
					class="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary-500/20 text-sm font-semibold ring-2 ring-surface-100-800-token"
					aria-hidden="true">{initials(viewer.name)}</span
				>
			{/if}
		{/each}
		{#if viewers.length > MAX}
			<span class="pl-2 text-sm text-surface-700-200-token" aria-hidden="true">+{viewers.length - MAX}</span>
		{/if}
	</span>
{/if}
