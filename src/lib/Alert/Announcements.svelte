<script lang="ts">
	import { page } from '$app/state';
	import Fa from 'svelte-fa';
	import { faArrowRight } from '@fortawesome/free-solid-svg-icons';
	import CarouselArrow from '#lib/Carousel/CarouselArrow.svelte';
	import DismissibleAlert from './DismissibleAlert.svelte';
	import { currentAnnouncements, type Announcement } from './announcements';

	let { items }: { items: Announcement[] } = $props();

	// No autoplay: a banner that moves on while it is being read loses the reader.
	const SWIPE_PX = 50;

	let shown = $derived(currentAnnouncements(items, new Date(), page.data.dismissedAlerts ?? []));
	let chosen = $state(0);
	let index = $derived(Math.min(chosen, shown.length - 1));

	const go = (i: number) => (chosen = (i + shown.length) % shown.length);

	function close(id: string) {
		shown = shown.filter((a) => a.id !== id);
	}

	let swipeFrom: { x: number; y: number } | null = null;

	function swipeEnd(event: PointerEvent) {
		if (!swipeFrom) return;
		const dx = event.clientX - swipeFrom.x;
		const dy = event.clientY - swipeFrom.y;
		swipeFrom = null;
		if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy)) go(index + (dx < 0 ? 1 : -1));
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'ArrowLeft') go(index - 1);
		if (event.key === 'ArrowRight') go(index + 1);
	}
</script>

{#snippet banner(a: Announcement)}
	<div data-testid="announcement-{a.id}" class="h-full [&>aside>div]:w-full [&>aside]:flex [&>aside]:h-full [&>aside]:items-center">
		<DismissibleAlert id={a.id} variant="variant-ghost-tertiary" onclose={() => close(a.id)}>
			<div class="flex w-full flex-col gap-3 md:flex-row md:items-center md:gap-4">
				{#if a.icon}
					<div class="hidden shrink-0 md:block"><Fa icon={a.icon} style="font-size:2em" /></div>
				{/if}
				<div class="flex-1 space-y-1">
					<h3 class="h3 flex items-center gap-2">
						{#if a.icon}<span class="md:hidden"><Fa icon={a.icon} /></span>{/if}
						{a.title}
					</h3>
					<p class="text-base">{a.message}</p>
				</div>
				{#if a.href && a.action}
					<a href={a.href} class="btn variant-filled-tertiary min-h-11 w-full shrink-0 md:w-auto">
						<span><Fa icon={faArrowRight} /></span><span>{a.action}</span>
					</a>
				{/if}
			</div>
		</DismissibleAlert>
	</div>
{/snippet}

{#if shown.length === 1}
	{@render banner(shown[0])}
{:else if shown.length > 1}
	<div
		role="region"
		aria-roledescription="carrousel"
		aria-label="Annonces"
		class="space-y-2"
		style="touch-action: pan-y"
		{onkeydown}
		onpointerdown={(e) => (swipeFrom = { x: e.clientX, y: e.clientY })}
		onpointerup={swipeEnd}
		onpointercancel={() => (swipeFrom = null)}
	>
		<!-- Stacked in one cell: the box is as tall as the tallest banner, so changing never moves the page. -->
		<div class="grid">
			{#each shown as a, i (a.id)}
				<div
					class="[grid-area:1/1] transition-[opacity,visibility] duration-150 motion-reduce:transition-none"
					class:invisible={i !== index}
					class:opacity-0={i !== index}
					inert={i !== index}
				>
					{@render banner(a)}
				</div>
			{/each}
		</div>
		<div class="flex items-center justify-center gap-1">
			<CarouselArrow
				direction="prev"
				class="flex h-11 w-11 items-center justify-center"
				onclick={() => go(index - 1)}
				aria-label="Annonce précédente"
			/>
			{#each shown as a, i (a.id)}
				<button
					type="button"
					class="flex h-11 w-11 items-center justify-center"
					aria-label="Annonce {i + 1} sur {shown.length}"
					aria-current={i === index}
					onclick={() => (chosen = i)}
				>
					<span
						class="block h-3 w-3 rounded-full {i === index
							? 'bg-tertiary-500'
							: 'bg-surface-400-500-token'}"
					></span>
				</button>
			{/each}
			<CarouselArrow
				direction="next"
				class="flex h-11 w-11 items-center justify-center"
				onclick={() => go(index + 1)}
				aria-label="Annonce suivante"
			/>
		</div>
		<p class="sr-only" aria-live="polite">Annonce {index + 1} sur {shown.length}</p>
	</div>
{/if}
