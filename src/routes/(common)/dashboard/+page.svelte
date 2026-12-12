<script lang="ts">
	import { page } from '$app/state';
	import Fa from 'svelte-fa';
	import { faBan, faInfo, faQuestion, faXmark } from '@fortawesome/free-solid-svg-icons';
	import { JsonView } from '@zerodevx/svelte-json-view';
	import { Accordion, AccordionItem } from '@skeletonlabs/skeleton';
	import * as m from '$msgs';
	import { capitalizeFirstLetter } from '#lib/helpers/stringHelpers.ts';
	import UnknownEmail from '#lib/Auth/UnknownEmail.svelte';
	import { UserEntries } from '#lib/User/index.ts';
	import ProfileHeader from '#lib/Dashboard/ProfileHeader.svelte';
	import MessagingCard from '#lib/Dashboard/MessagingCard.svelte';
	import AccountPanels from '#lib/Dashboard/AccountPanels.svelte';

	const session = $derived(page.data.session);
	const user = $derived(page.data.user);

	// Suspension withholds privileges without ending the identity: signing in
	// still works. Said plainly here because the alternative is a site that has
	// silently stopped working, with nothing on screen to explain why — and a
	// suspended user who is told nothing has no way to know who to ask.
	const suspended = $derived(Boolean(user?.suspended));
	const suspensionReason = $derived(user?.suspensionReason);

	/**
	 * Whether this visitor is somebody the service has never heard of.
	 *
	 * Not simply "has no role": suspension withholds the role — that is what
	 * strips the privileges — so a suspended user reaches this page looking
	 * exactly like a stranger. Telling them their email is unrecognised sends
	 * them to support with the wrong question and hides the one fact that would
	 * explain their afternoon. They are known, they were granted a role, and it
	 * was taken away on purpose; the suspension notice is their answer.
	 */
	const unknownEmail = $derived(!user?.role && !user?.suspended);
	let unknownEmailVisible = $state(true);
</script>

<svelte:head>
	<title>
		{user?.name || session?.user?.name} - {capitalizeFirstLetter(page.data.organization.formatted_name)}
	</title>
</svelte:head>

<div class="section-container">
	{#if session?.user}
		<div class="flex w-full flex-col gap-6">
			{#if suspended}
				<div class="alert variant-filled-warning" data-testid="suspended-banner">
					<span><Fa icon={faBan} size="lg" /></span>
					<div class="alert-message">
						<p>{m.ACCESS_SUSPENDED_BANNER()}</p>
						{#if suspensionReason}
							<p class="text-sm opacity-90">{suspensionReason}</p>
						{/if}
					</div>
				</div>
			{/if}

			{#if unknownEmail && unknownEmailVisible}
				<aside class="alert variant-ghost">
					<div><Fa style="font-size:3em" icon={faQuestion} /></div>
					<UnknownEmail {session} />
					<div class="alert-actions">
						<button onclick={() => (unknownEmailVisible = false)} class="btn-icon min-h-11 min-w-11">
							<Fa style="font-size:2em" icon={faXmark} />
						</button>
					</div>
				</aside>
			{/if}

			<!-- The header and messaging side by side from md up; on a phone messaging is
			     right under the header, so it is on the first screen without scrolling. -->
			<div class="grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-start">
				<ProfileHeader />
				<MessagingCard />
			</div>

			<AccountPanels />

			{#if user?.uid}
				<UserEntries userUid={user.uid} />
			{/if}

			{#if import.meta.env.DEV}
				<Accordion>
					<AccordionItem>
						<svelte:fragment slot="lead"><Fa icon={faInfo} /></svelte:fragment>
						<svelte:fragment slot="summary">{m.DASHBOARD_TECH_TITLE()}: session</svelte:fragment>
						<svelte:fragment slot="content">
							<div class="p-2 text-lg"><JsonView json={session} /></div>
						</svelte:fragment>
					</AccordionItem>
					<AccordionItem>
						<svelte:fragment slot="lead"><Fa icon={faInfo} /></svelte:fragment>
						<svelte:fragment slot="summary">{m.DASHBOARD_TECH_TITLE()}: user</svelte:fragment>
						<svelte:fragment slot="content">
							<div class="p-2 text-lg"><JsonView json={user} /></div>
						</svelte:fragment>
					</AccordionItem>
				</Accordion>
			{/if}
		</div>
	{/if}
</div>

<style lang="postcss">
	.section-container {
		@apply mx-auto flex w-full max-w-7xl items-start justify-center p-4 py-6;
	}
</style>
