<script lang="ts">
	import Fa from 'svelte-fa';
	import { faCaretDown, faGear, faInbox } from '@fortawesome/free-solid-svg-icons';
	import { popup } from '@skeletonlabs/skeleton';
	import { page } from '$app/state';
	import * as m from '$msgs';
	import { base } from '#lib/utils/base.ts';

	const isAdmin = $derived(
		page.data?.user?.role === 'superuser' || page.data?.user?.role === 'administrator'
	);
	const active = $derived(page.url.pathname.startsWith(`${base()}/web/settings`));
</script>

{#if page.data.session?.user && isAdmin}
	<button
		use:popup={{ event: 'click', target: 'settings' }}
		title={m.SETTINGS_MENU()}
		aria-label={m.SETTINGS_MENU()}
		class="{active ? '!bg-primary-500' : ''} btn btn-sm hover:variant-soft-primary min-h-11"
		data-testid="settings-menu"
	>
		<span class="hidden lg:inline-block align-text-bottom"><Fa icon={faGear} size="lg" /></span
		><span class="lg:hidden"><Fa icon={faGear} size="sm" /></span>
		<span class="opacity-50"><Fa icon={faCaretDown} /></span>
	</button>
	<div class="contents">
		<div class="card p-4 w-60 shadow-xl" data-popup="settings">
			<nav class="list-nav">
				<ul>
					<li>
						<a href="{base()}/web/settings">
							<span class="w-6 text-center"><Fa icon={faInbox} /></span>
							<span>{m.SETTINGS_MESSAGING()}</span>
						</a>
					</li>
				</ul>
			</nav>
		</div>
	</div>
{/if}
