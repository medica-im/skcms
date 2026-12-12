<script lang="ts">
	import Fa from 'svelte-fa';
	import { faUser } from '@fortawesome/free-solid-svg-icons';
	import { base } from '#lib/utils/base.ts';

	let {
		picture,
		size = 'sm',
		alt = ''
	}: {
		/** What the API gives for a user: both sizes, or nothing. */
		picture: { sm: string; lg: string } | null | undefined;
		/** 28px inside a control, 40px in a list, 64px in a header. */
		size?: 'xs' | 'sm' | 'md';
		alt?: string;
	} = $props();

	const box = $derived(size === 'md' ? 'h-16 w-16' : size === 'xs' ? 'h-7 w-7' : 'h-10 w-10');
	// Uploaded pictures are served from the site's media folder, the Google one from Google.
	const address = (url: string) => (url.startsWith('/') ? `${base()}${url}` : url);
</script>

<span
	class="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-500/10 {box}"
	data-testid="user-picture"
	data-has-picture={!!picture}
>
	{#if picture}
		<img
			class="h-full w-full object-cover"
			src={address(size === 'md' ? picture.lg : picture.sm)}
			{alt}
			loading="lazy"
			referrerpolicy="no-referrer"
		/>
	{:else}
		<Fa icon={faUser} class="text-surface-600" size={size === 'md' ? 'lg' : 'sm'} />
	{/if}
</span>
