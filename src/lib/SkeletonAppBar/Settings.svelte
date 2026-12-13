<script lang="ts">
	import Fa from 'svelte-fa';
	import {
		faAddressBook,
		faAt,
		faClipboardCheck,
		faCopy,
		faEnvelope,
		faEnvelopeOpenText,
		faGear,
		faHexagonNodes,
		faInbox,
		faUsers,
		faCaretDown
	} from '@fortawesome/free-solid-svg-icons';
	import BookUser from '@lucide/svelte/icons/book-user';
	import { popup } from '@skeletonlabs/skeleton';
	import { page } from '$app/state';
	import * as m from '$msgs';
	import { base } from '#lib/utils/base.ts';
	import { userRoles } from '#lib/auth/roles.ts';

	const roles = $derived(userRoles(page.data?.user?.role));
	const active = $derived(page.url.pathname.startsWith(`${base()}/web/settings`));
</script>

<!--
	The site's own settings, for administrators: what the person does for the site rather than
	for themselves (the account menu is the person's own). Three titled groups, so a long list
	reads as three short ones. Superusers have a few more entries in each.
-->
{#if page.data.session?.user && roles.Admin}
	<button
		use:popup={{ event: 'click', target: 'settings' }}
		title={m.SETTINGS_MENU()}
		aria-label={m.SETTINGS_MENU()}
		class="{active ? '!bg-primary-500' : ''} btn btn-sm hover:variant-soft-primary min-h-11 max-lg:!w-11 max-lg:!p-0 max-lg:inline-flex max-lg:items-center max-lg:justify-center"
		data-testid="settings-menu"
	>
		<span class="hidden lg:inline-block align-text-bottom"><Fa icon={faGear} size="lg" /></span
		><span class="max-lg:!ml-0 flex items-center justify-center lg:hidden"><Fa icon={faGear} size="sm" /></span>
		<span class="opacity-50 max-lg:hidden"><Fa icon={faCaretDown} /></span>
	</button>
	<div class="contents">
		<div class="card p-4 w-64 shadow-xl max-h-[70dvh] overflow-y-auto" data-popup="settings" data-testid="settings-popup">
			<nav class="list-nav space-y-2">
				<section aria-labelledby="settings-content">
					<h6 class="h6 px-4 pt-1" id="settings-content">{m.SETTINGS_GROUP_CONTENT()}</h6>
					<ul>
						<li>
							<a href="{base()}/web/entries">
								<span class="w-6 text-center"><Fa icon={faHexagonNodes} /></span>
								<span>Toutes les entrées</span>
							</a>
						</li>
						<li>
							<a href="{base()}/web/quality">
								<span class="w-6 text-center"><Fa icon={faClipboardCheck} /></span>
								<span>{m.QUALITY_NAV()}</span>
							</a>
						</li>
						{#if roles.SuperUser}
							<li>
								<a href="{base()}/web/effector-types">
									<span class="w-6 text-center"><Fa icon={faHexagonNodes} /></span>
									<span>{m.CATEGORIES()}</span>
								</a>
							</li>
							<li>
								<a href="{base()}/web/clone">
									<span class="w-6 text-center"><Fa icon={faCopy} /></span>
									<span>Cloner une fiche</span>
								</a>
							</li>
						{/if}
					</ul>
				</section>
				<section aria-labelledby="settings-people">
					<h6 class="h6 px-4 pt-1" id="settings-people">{m.SETTINGS_GROUP_PEOPLE()}</h6>
					<ul>
						<li>
							<a href="{base()}/web/users">
								<span class="w-6 text-center"><Fa icon={faUsers} /></span>
								<span>Utilisateurs</span>
							</a>
						</li>
						<li>
							<a href="{base()}/web/invite/invitees">
								<span class="w-6 text-center"><Fa icon={faEnvelope} /></span>
								<span class="capitalize">{m.invitation({ count: 2 })}</span>
							</a>
						</li>
						<li>
							<a href="{base()}/web/invite/email-template">
								<span class="w-6 text-center"><Fa icon={faEnvelopeOpenText} /></span>
								<span>{m.EMAIL_TEMPLATE_NAV()}</span>
							</a>
						</li>
					</ul>
				</section>
				<section aria-labelledby="settings-site">
					<h6 class="h6 px-4 pt-1" id="settings-site">{m.SETTINGS_GROUP_SITE()}</h6>
					<ul>
						<li>
							<a href="{base()}/web/association">
								<span class="w-6 text-center"><BookUser size={16} /></span>
								<span>{m.ASSOCIATION_TITLE()}</span>
							</a>
						</li>
						<li>
							<a href="{base()}/web/directories">
								<span class="w-6 text-center"><Fa icon={faAddressBook} /></span>
								<span>{m.DIRECTORIES_NAV()}</span>
							</a>
						</li>
						<li>
							<a href="{base()}/web/settings" data-testid="messaging-settings-link">
								<span class="w-6 text-center"><Fa icon={faInbox} /></span>
								<span>{m.SETTINGS_MESSAGING()}</span>
							</a>
						</li>
						{#if roles.SuperUser}
							<li>
								<a href="{base()}/web/email">
									<span class="w-6 text-center"><Fa icon={faAt} /></span>
									<span>Email</span>
								</a>
							</li>
						{/if}
					</ul>
				</section>
			</nav>
		</div>
	</div>
{/if}
