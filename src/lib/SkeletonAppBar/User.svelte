<script lang="ts">
	import { resolve } from '$app/paths';
	import { base } from '#lib/utils/base.ts';

	// SignOut builds action={`/${signOutPage}`} with no base path, so left at
	// the default this form posts to the DOMAIN root — WordPress, on unipa.fr —
	// and the HTML 404 that comes back fails as "Unexpected token '<'".
	// `base` is '' for a site at its own root, so this stays "signout" there.
	const signOutPath = base() ? `${base().slice(1)}/signout` : 'signout';
	import * as m from '$msgs';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import CountBadge from '#lib/components/Directory/CountBadge.svelte';
	import { refreshUnread, startLive, unread } from '#lib/Messaging/unread.svelte.ts';
	import { SignOut } from '@auth/sveltekit/components';
	import { getDrawerStore } from '@skeletonlabs/skeleton';
	import { popup } from '@skeletonlabs/skeleton';
	import { faCaretDown } from '@fortawesome/free-solid-svg-icons';
	import { invalidateAll } from '$app/navigation';


	import BookUser from '@lucide/svelte/icons/book-user';
	import Fa from 'svelte-fa';
	import {
		faAt,
		faInbox,
	faCopy,
		faBars,
		faInfo,
		faTimeline,
		faBookMedical,
		faHouse,
		faMapLocationDot,
		faAddressBook,
		faClipboardCheck,
		faEnvelope,
		faBlog,
		faRightToBracket,
		faRightFromBracket,
		faUserPlus,
		faUser,
		faUsers,
		faHexagonNodes,
		faEnvelopeOpenText
	} from '@fortawesome/free-solid-svg-icons';
	let { embedded = false}: { embedded?: boolean; } = $props();
	const drawerStore = getDrawerStore();

	// ListItem Click Handler
	function onListItemClick(): void {
		// On Drawer embed Only:
		if (!embedded) return;
		drawerStore.close();
	}

	let session = $derived(page.data.session);
	// Once signed in, so the number is there before the menu is first opened.
	$effect(() => {
		if (!session?.user) return;
		untrack(refreshUnread);
		// Live: the number follows the inboxes without a reload; closed on sign-out.
		return startLive();
	});
	let signin = $derived(encodeURI(resolve(`signin?redirectTo=${page.url.pathname}`)));
	let isStaffOrHigher = $derived.by(()=> {
		const role = page.data?.user?.role;
		if ( !role ) return false
		return ["superuser", "administrator", "staff"].includes(role)
	})
	let classesActive = $derived((href: string) => {
		return page.url.pathname == href ? '!bg-primary-500' : '';
	});

	//let classesActive = (href: string) => (href === page.url.pathname ? '!bg-primary-500' : '');
</script>

{#if session?.user}
	<!--
		The same gap the app bar's trail puts between its own children, so the
		spacing across theme | user | sign-out is even.

		This was `gap-0`, which made the row read as two clusters rather than
		three controls: the theme button sat a trail `space-x` away while user
		and sign-out were flush against each other, looking like one widget.
		They are siblings here rather than in the trail, so the value has to be
		repeated — keep it in step with `slotTrail` in SkeletonAppBar.svelte.

		4px below lg rather than 8px: on a phone the trail ends at the bar's own
		8px of padding, and the last control read as pressed against the edge of
		the screen. The room comes from between the controls, which have it to
		spare, rather than from the controls themselves — every one of them
		stays at its 44px minimum.
	-->
	<!--
		No `flex-wrap`: the row is narrower than the two controls need once the
		user's name is shown, so wrapping dropped sign-out onto a second line
		60px below the user menu, where it read as a control knocked out of
		alignment. They are one group and belong on one line; `items-center`
		keeps them level whatever their individual heights.
	-->
	<div class="flex items-center gap-1 lg:gap-4">
		<button
			use:popup={{ event: 'click', target: 'user' }}
			onclick={refreshUnread}
			title={session.user.name}
			class="{classesActive(resolve('dashboard'))} btn btn-sm hover:variant-soft-primary min-h-11 relative max-lg:!w-11 max-lg:!p-0 max-lg:inline-flex max-lg:items-center max-lg:justify-center"
			data-testid="user-menu"
			><span class="hidden lg:inline-block align-text-bottom"><Fa icon={faUser} size="lg" /></span
			><span class="max-lg:!ml-0 flex items-center justify-center lg:hidden"><Fa icon={faUser} size="sm" /></span>
			<span class="hidden lg:inline-block">{session.user.name}</span>
			<span class="opacity-50 max-lg:hidden"><Fa icon={faCaretDown} /></span>
			<!-- Below lg this is the only control beside the name, so the unread count shows on it. -->
			{#if unread.count}
				<span class="absolute right-1 top-1 h-3 w-3 rounded-full bg-error-500 lg:hidden" data-testid="unread-dot"></span>
			{/if}
		</button>
		<SignOut
			signOutPage={signOutPath}
			options={{
				redirect: true,
				redirectTo: decodeURIComponent(page.url.pathname)
			}}
			className=""
		>
			<div slot="submitButton" class="btn btn-sm hover:variant-soft-primary min-h-11 max-lg:hidden">
				<span class="hidden lg:inline-block align-text-bottom"
					><Fa icon={faRightFromBracket} size="lg" /></span
				><span class="lg:hidden align-text-bottom"><Fa icon={faRightFromBracket} size="sm" /></span>
				<span class="hidden lg:inline-block">{m.NAVBAR_LOGOUT()}</span>
                <input type="hidden" name="redirectTo" value={decodeURIComponent(page.url.pathname)} />
			</div>
		</SignOut>
		<!--
			`contents`, so the wrapper is not a third item in the flex row above.
			The popup card it holds is positioned by Skeleton and takes no space,
			but the wrapper itself did — harmless while the row was `gap-0`, an
			extra gap's worth of dead space after sign-out now that it is not.
		-->
		<div class="contents">
			<!-- popup -->
			<!-- prettier-ignore -->
			<div class="card p-4 w-60 shadow-xl" data-popup="user" data-testid="account-menu">
				<nav class="list-nav">
					<ul>

						<li>
							<a
								href="{base()}/dashboard"
								title={session.user.name}
							>
								<span class="w-6 text-center"><Fa icon={faUser} /></span>
								<span>{session.user.name}</span>
							</a>
							<a href="{base()}/web/messages">
									<span class="w-6 text-center"><Fa icon={faInbox} /></span>
									<span class="relative pr-4"
										>{m.MESSAGING_MENU_MESSAGES()}<CountBadge count={unread.count} /></span
									>
								</a>
								<a href="{base()}/web/guide-utilisation">
								<span class="w-6 text-center"><Fa icon={faHexagonNodes} /></span>
								<span>Guide d'utilisation</span>
							</a>
							{#if isStaffOrHigher}
								<a href="{base()}/web/entry">
									<span class="w-6 text-center"><Fa icon={faHexagonNodes} /></span>
									<span>Créer une entrée</span>
								</a>
							{/if}
							<span class="contents lg:hidden">
								<SignOut
									signOutPage={signOutPath}
									options={{ redirect: true, redirectTo: decodeURIComponent(page.url.pathname) }}
									className="w-full"
								>
									<div slot="submitButton" class="flex items-center gap-4 text-left">
										<span class="w-6 text-center"><Fa icon={faRightFromBracket} /></span>
										<span>{m.NAVBAR_LOGOUT()}</span>
									</div>
								</SignOut>
							</span>
							<!--hr class="my-4"-->
							<!--a href="/{ facility.category.slug }/projet-de-sante">
							<span class="w-6 text-center"><Fa icon={faBookMedical} /></span>
							<span>{m.NAVBAR_HEALTH_PROJECT()}</span>
						</a-->
						</li>
					</ul>
				</nav>
			</div>
		</div>
	</div>
{:else}
	<a
		class="{classesActive(signin)} btn btn-sm lg:btn-md hover:variant-soft-primary min-h-11 max-lg:!w-11 max-lg:!p-0 max-lg:inline-flex max-lg:items-center max-lg:justify-center"
		href={signin}
		title={m.NAVBAR_LOGIN()}
		data-testid="signin-button"
	>
		<span class="hidden lg:inline-block align-text-bottom"><Fa icon={faRightToBracket} size="lg" /></span>
		<span class="max-lg:!ml-0 flex items-center justify-center lg:hidden"><Fa icon={faRightToBracket} size="sm" /></span>
		<span class="hidden xl:inline-block">{m.NAVBAR_LOGIN()}</span>
	</a>
{/if}
