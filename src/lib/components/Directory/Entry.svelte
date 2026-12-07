<script lang="ts">
	import Phones from '#lib/Directory/Phone/Phones.svelte';
	import FacilityLink from '#lib/Facility/FacilityLink.svelte';
	import Avatar from '#lib/components/Effector/Avatar/Avatar.svelte';
	import CommunityAddress from '#lib/Address/CommunityAddress.svelte';
	import { useCardDisplay } from './cardDisplay.ts';
	import { cardTitle } from './cardTitle.ts';
	import Tag from '#lib/Tag/Tag.svelte';
	import { entrySlugPageUrl } from '#lib/utils/utils.ts';
	import type { Entry } from '#lib/store/directoryStoreInterface.ts';
	import * as m from '$msgs';
	let { entry, displayAvatar }: { entry: Entry; displayAvatar: boolean } = $props();

	const display = useCardDisplay();
	const avatar = $derived(entry.avatar);

	const title = $derived(cardTitle(entry, display().card_name_and_label));
</script>

<div style="all: unset;">
	<!-- Positioned so the name's link can stretch over the card (see the h3 below). -->
	<div
		data-testid="entry-card"
		data-entry-uid={entry.uid}
		class="relative flex flex-col items-top rounded lg:rounded-lg lg:flex-row variant-soft-surface m-4 w-full"
	>
		{#if displayAvatar == true}
			<div class="p-4 lg:p-0">
				<Avatar {avatar} name={entry.name} size="sm" />
			</div>
		{/if}
		<div class="p-4 space-y-1 flex-1">
			<div class="flex items-center justify-between">
				<!-- The one link to the entry. Its ::after covers the whole card, so a click anywhere
					 opens the entry while this stays a real link: new tab, keyboard, screen reader.
					 The controls below sit above it (relative z-10) and keep their own targets. -->
				<h3 class="h3">
					<a
						href={entrySlugPageUrl(entry)}
						class="after:absolute after:inset-0 after:rounded lg:after:rounded-lg"
						>{title.title}</a
					>
				</h3>
				{#if entry.active === false}
					<span class="badge variant-filled-error badge-sm" title={m.ENTRY_INACTIVE()}
						>{m.INACTIVE()}</span
					>
				{/if}
			</div>
			{#if title.fullName}
				<p data-testid="entry-full-name" class="text-surface-600-300-token">{title.fullName}</p>
			{/if}
			<!--
			{#if (import.meta.env.VITE_DEV == 'true')}
			<p class="text-xs">{entry.effector_uid}</p>
			{/if}
			-->
			<div class="flex flex-wrap gap-2">
				<h4 class="h4"><i>{entry.effector_type.label}</i></h4>
				<Tag data={entry?.tags} compact={true} />
			</div>

			{#if entry.phones?.length}
				<div class="relative z-10 w-fit"><Phones data={entry.phones} /></div>
			{/if}
			{#if display().card_address === 'address'}
				<CommunityAddress data={entry.address} navigation={display().list_navigation} />
			{:else}
				<div class="space-y-1">
					{#if entry.facility}
						<div class="relative z-10 w-fit"><FacilityLink data={entry.facility} /></div>
					{/if}
				</div>
			{/if}
		</div>
	</div>
</div>
