<script lang="ts">
	import { variables } from '$src/lib/utils/constants';
	import { page } from '$app/state';
	
	import { capitalizeFirstLetter } from '#lib/helpers/stringHelpers.ts';
	import * as m from '$msgs';
	import Contact from '#lib/Contact/Contact.svelte';
	import Establishments from '#lib/Contact/Establishments.svelte';
	import ContactForm from '#lib/Messaging/ContactForm.svelte';
    import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>
		{m.CONTACT_TITLE()} - {capitalizeFirstLetter(page.data.organization.formatted_name, variables.DEFAULT_LANGUAGE)}
	</title>
</svelte:head>

<!-- programs -->
<section id="programs" class="bg-surface-100-800-token programs-gradient">
	<div class="section-container">
		{#if data.establishments.length}
			<Establishments places={data.establishments} />
			<hr class="my-8 opacity-50" />
			<h2 class="h2 mb-4">Siège social</h2>
		{/if}
		<Contact data={data.fullentry} />
		{#if data.contactInbox.open && data.contactInbox.uid}
			<hr class="my-8 opacity-50" />
			<div class="mx-auto max-w-2xl">
				<ContactForm
					inboxUid={data.contactInbox.uid}
					signedIn={!!page.data.session}
					retentionMonths={data.contactInbox.retention_months}
				/>
			</div>
		{/if}
	</div>
</section>

<style lang="postcss">
	.section-container {
		@apply mx-auto w-full max-w-7xl p-4 py-8 md:py-12;
	}
	/* Programs Gradient */
	/* prettier-ignore */
	.programs-gradient {
		background-image:
			radial-gradient(at 0% 0%, rgba(var(--color-secondary-500) / 0.33) 0px, transparent 50%),
			radial-gradient(at 100% 0%,  rgba(var(--color-primary-500) / 0.33) 0px, transparent 50%);
	}
</style>
