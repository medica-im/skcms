<script lang="ts">
	import Fa from 'svelte-fa';
	import { faArrowUpRightFromSquare } from '@fortawesome/free-solid-svg-icons';
	import { invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import * as m from '$msgs';
	import { providers } from '#lib/Auth/data.ts';
	import { roleLabel } from '#lib/roles.ts';
	import UserPicture from '#lib/User/UserPicture.svelte';
	import { pictureOf } from '#lib/User/picture.ts';
	import type { Entry } from '#lib/store/directoryStoreInterface.ts';
	import { renameMe } from '$src/profile.remote.ts';
	import UseForEntry from './UseForEntry.svelte';

	const MAX_NAME = 100;

	const session = $derived(page.data.session);
	const user = $derived(page.data.user);
	const provider = $derived(providers.find((e) => e.name == session?.user?.provider));
	const providerLabel = $derived(provider?.label ?? 'Google');
	const googleName = $derived(session?.user?.name ?? '');
	const googlePicture = $derived(pictureOf(null, user?.picture ?? session?.user?.image));

	const entries: Entry[] = $derived(page.data.entries ?? []);
	const owned = $derived(
		user?.uid ? entries.filter((entry) => entry.owner?.includes(user.uid)) : []
	);

	let name = $derived(user?.name ?? '');
	let saving = $state(false);
	let result: 'saved' | 'error' | null = $state(null);
	const changed = $derived(name.trim() !== (user?.name ?? ''));

	async function save(event: SubmitEvent) {
		event.preventDefault();
		saving = true;
		result = null;
		try {
			const outcome = await renameMe({ name });
			result = outcome.success ? 'saved' : 'error';
			if (outcome.success) await invalidate('app:entries');
		} catch {
			result = 'error';
		} finally {
			saving = false;
		}
	}
</script>

<section class="space-y-4" aria-labelledby="account-title">
	<h2 class="h3" id="account-title">{m.DASHBOARD_ACCOUNT_TITLE()}</h2>
	<div class="grid gap-4 md:grid-cols-2">
		<div class="card p-4 space-y-4" data-testid="provider-panel">
			<h3 class="h4 flex items-center gap-2">
				{#if provider}<Fa icon={provider.icon} />{/if}
				{m.DASHBOARD_PROVIDER_TITLE({ provider: providerLabel })}
			</h3>
			<p class="text-surface-700-200-token">{m.DASHBOARD_PROVIDER_HINT({ provider: providerLabel })}</p>
			<dl class="space-y-3">
				<div>
					<dt class="font-semibold">{m.DASHBOARD_PROVIDER_NAME()}</dt>
					<dd class="break-words" data-testid="provider-name">{googleName}</dd>
				</div>
				<div>
					<dt class="font-semibold">{m.DASHBOARD_PROVIDER_EMAIL()}</dt>
					<dd class="break-all" data-testid="provider-email">{session?.user?.email}</dd>
				</div>
				<div>
					<dt class="font-semibold">{m.DASHBOARD_PROVIDER_PHOTO()}</dt>
					<dd><UserPicture picture={googlePicture} size="md" /></dd>
				</div>
			</dl>
			{#if providerLabel === 'Google'}
				<a
					class="btn min-h-11 variant-ghost-surface"
					href="https://myaccount.google.com"
					target="_blank"
					rel="external noreferrer"
				>
					<span>{m.DASHBOARD_PROVIDER_MANAGE()}</span>
					<Fa icon={faArrowUpRightFromSquare} />
				</a>
			{/if}
		</div>

		<div class="card p-4 space-y-4" data-testid="site-panel">
			<h3 class="h4">{m.DASHBOARD_SITE_TITLE()}</h3>
			<p class="text-surface-700-200-token">{m.DASHBOARD_SITE_HINT()}</p>

			<form class="space-y-2" onsubmit={save}>
				<label class="label">
					<span class="font-semibold">{m.DASHBOARD_NAME()}</span>
					<input class="input min-h-11" type="text" maxlength={MAX_NAME} required bind:value={name} />
				</label>
				<p class="text-surface-700-200-token">{m.DASHBOARD_NAME_HELP()}</p>
				<div class="flex flex-wrap items-center gap-3">
					<button
						type="submit"
						class="btn min-h-11 variant-filled-primary"
						disabled={!changed || saving || !name.trim()}
					>
						{m.DASHBOARD_NAME_SAVE()}
					</button>
					{#if googleName && googleName !== name}
						<button type="button" class="btn min-h-11 variant-ghost-surface" onclick={() => (name = googleName)}>
							{m.DASHBOARD_NAME_USE_PROVIDER({ provider: providerLabel })}
						</button>
					{/if}
				</div>
				{#if result === 'saved'}
					<p class="text-success-800-100-token" role="status">{m.DASHBOARD_NAME_SAVED()}</p>
				{:else if result === 'error'}
					<p class="text-error-700-200-token" role="alert">{m.DASHBOARD_NAME_ERROR()}</p>
				{/if}
			</form>

			<div>
				<p class="font-semibold">{m.DASHBOARD_ROLE()}</p>
				<p data-testid="site-role">{user?.role ? roleLabel(user.role) : m.DASHBOARD_NO_ROLE()}</p>
			</div>

			<div class="space-y-3" data-testid="site-photo">
				<p class="font-semibold">{m.DASHBOARD_PHOTO_TITLE()}</p>
				{#if user?.uploaded_picture}
					<UserPicture picture={user.uploaded_picture} size="md" />
					<p class="text-surface-700-200-token">{m.USER_PICTURE_VISIBILITY()}</p>
					<UseForEntry entries={owned.map((entry) => ({ uid: entry.uid, name: entry.name }))} />
				{:else}
					<p>{m.DASHBOARD_PHOTO_NONE()}</p>
					{#if googlePicture}
						<p class="text-surface-700-200-token">{m.DASHBOARD_PHOTO_PROVIDER({ provider: providerLabel })}</p>
					{/if}
				{/if}
			</div>
		</div>
	</div>
</section>
