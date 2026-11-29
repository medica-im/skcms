<script lang="ts">
	import type { User } from '#lib/interfaces/v2/user.ts';
	import type { Role } from '#lib/interfaces/v2/invitee.ts';
	import Fa from 'svelte-fa';
	import {
		faEnvelope,
		faUser,
		faChevronRight,
		faEnvelopeOpenText
	} from '@fortawesome/free-solid-svg-icons';
	import RoleBadge from '#lib/RoleBadge.svelte';
	import { base } from '#lib/utils/base.ts';
	import ListDateTime from '#lib/components/DateTime/ListDateTime.svelte';
	import * as m from '$msgs';

	let {
		user,
		showLink = true,
		showInvitation = false
	}: { user: User; showLink?: boolean; showInvitation?: boolean } = $props();

	let primaryRole = $derived(
		user.access.length > 0 ? user.access[0].role as Role : 'anonymous' as Role
	);
</script>

<div data-testid="user-card" class="card variant-ghost relative p-3 flex flex-col gap-3 lg:grid lg:grid-cols-[40px_1fr_1.5fr_150px_120px_36px] lg:items-center lg:justify-items-start lg:gap-4 hover:variant-soft transition-colors {showLink ? 'pr-10 lg:pr-3' : ''}">
	<!-- Avatar/Icon -->
	<div class="flex items-center gap-3 lg:contents">
		<div class="w-10 h-10 rounded-full bg-surface-500/10 flex items-center justify-center flex-shrink-0">
			<Fa icon={faUser} class="text-surface-600" />
		</div>

		<!-- Name. As a link it stretches over the whole card (after:inset-0), so the row opens the
			 user wherever it is clicked while staying one link, named after the person. -->
		{#if showLink}
			<a
				href="{base()}/web/users/{user.uid}"
				class="font-semibold truncate min-w-0 after:absolute after:inset-0 after:rounded-container-token"
			>{user.name || user.email || '—'}</a>
		{:else}
			<span class="font-semibold truncate">{user.name || '—'}</span>
		{/if}
	</div>

	<!-- Email -->
	<div class="flex items-center gap-2 min-w-0">
		<span class="w-4 flex-shrink-0"><Fa icon={faEnvelope} size="sm" /></span>
		<span class="truncate">{user.email || '—'}</span>
	</div>

	<!-- Role Badge -->
	<RoleBadge role={primaryRole} uniform />

	<!-- Created Date -->
	<span>
		<ListDateTime value={user.createdAt} />
	</span>

	{#if showLink}
		<span
			class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 lg:static lg:translate-y-0 lg:justify-self-end"
			aria-hidden="true"
		><Fa icon={faChevronRight} /></span>
	{/if}

	{#if showInvitation}
		<div class="lg:col-span-full">
			{#if user.invitationUid}
				<a
					href="{base()}/web/invite/invitees/{user.invitationUid}"
					class="btn variant-ghost-primary min-h-11"
					data-testid="user-invitation-link"
				>
					<span class="badge variant-filled-primary"><Fa icon={faEnvelopeOpenText} /></span>
					<span>{m.USER_INVITATION_LINK()}</span>
				</a>
			{:else}
				<p class="flex items-center gap-2" data-testid="user-no-invitation">
					<span class="w-4 flex-shrink-0"><Fa icon={faEnvelopeOpenText} size="sm" /></span>
					<span>{m.USER_NO_INVITATION()}</span>
				</p>
			{/if}
		</div>
	{/if}
</div>
