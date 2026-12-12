<script lang="ts">
	import { base } from '#lib/utils/base.ts';
	import { page } from '$app/state';
	import { getLocale } from "$prgld/runtime.js";
	import * as m from "$msgs";
	import { variables } from '#lib/utils/constants.ts';
	import SocialNetworks from '../SoMed/SoMed.svelte';
	import BlogIconLink from '#lib/Ghost/BlogIconLink.svelte';
	import { capitalizeFirstLetter } from '#lib/helpers/stringHelpers.ts';
	import { programsNavLinks, menuNavCats } from '$var/variables.ts';
	import { contactPages } from '#lib/SkeletonAppBar/contactRail.ts';
	import { programsHeading } from '#lib/HealthPrograms/copy.ts';

	// A site that split its contact into pages lists them as a chapter of their own; the others keep the one link.
	const contact = contactPages(menuNavCats);
</script>

<footer class="page-footer text-xs md:text-base">
	<div class="w-full max-w-7xl mx-auto p-4 py-16 md:py-24 space-y-10">
		<!-- Row 1 -->
		<div class="md:flex md:justify-between">
			<div class="mb-6 md:mb-0">
				<a
					data-sveltekit-preload-data="false"
					href="{base()}/"
					title={m.NAVBAR_GO_HOME()}
				>
					<div class="flex space-x-2 lg:space-x-4">
						<span class="flex w-8 h-8 lg:w-12 lg:h-12"></span>
						<div>
						<h4 class="h4">
							{capitalizeFirstLetter(page.data.organization.formatted_name, getLocale())}
						</h4>
							<p>{page.data.organization.contact.address.street}</p>
							<p>{page.data.organization.contact.address.city}</p>
						</div>
					</div>
				</a>
			</div>
			<!-- Four chapters make two rows of two on a phone, with no hole in the second. -->
			<div class="grid grid-cols-2 gap-8 sm:gap-6 {contact.length ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'}">
				<div>
					<h6 class="mb-6 text-sm font-semibold uppercase">
						{capitalizeFirstLetter(m.RESOURCES(), getLocale())}
					</h6>
					<ul class="font-medium">
						<!--li class="mb-4">
							<a data-sveltekit-preload-data="false" href="{base}/">
								{m.HOME_TITLE()}
							</a>
						</li-->
						<li class="mb-4">
							<a
								href={`${base()}${page.data.directory.setting.path || '/'}`}
							>{m.ADDRESSBOOK_TITLE()}</a>
						</li>
						<!--li class="mb-4">
							<a href="{base}/sites"> Sites </a>
						</li-->
						{#if page.data.organization.google_calendar_id && page.data.organization.google_calendar_api_key}
							<li class="mb-4"><a href="{base()}/calendrier">{m.CALENDAR()}</a></li>
						{/if}

						{#if !contact.length}
							<li class="mb-4"><a href="{base()}/contact">Contact</a></li>
						{/if}
					</ul>
				</div>
				{#if contact.length}
					<div data-testid="footer-contact">
						<h6 class="mb-6 text-sm font-semibold uppercase">Contact</h6>
						<ul class="font-medium">
							{#each contact as { href, label }}
								<li class="mb-4"><a href={`${base()}${href}`} class="hover:underline">{label}</a></li>
							{/each}
						</ul>
					</div>
				{/if}
				<!--
					Built from programsNavLinks rather than listed here, so a mission
					added to the site's nav data reaches the footer at the same time
					as the app bar and the home page, instead of being remembered here.
				-->
				{#if Object.keys(programsNavLinks).length > 0}
					<div>
						<h6 class="mb-6 text-sm font-semibold uppercase">
							{capitalizeFirstLetter(
								programsHeading(page.data.organization?.category?.name),
								getLocale()
							)}
						</h6>
						<ul class="font-medium">
							{#each Object.values(programsNavLinks) as navLink}
								<li class="mb-4">
									<a href={navLink.href} class="hover:underline"
										>{navLink.title[variables.DEFAULT_LANGUAGE as keyof object]}</a
									>
								</li>
							{/each}
						</ul>
					</div>
				{/if}
				<div>
					<h6 class="mb-6 text-sm font-semibold uppercase">
						{capitalizeFirstLetter(m.LEGAL(), variables.DEFAULT_LANGUAGE)}
					</h6>
					<ul class="font-medium">
						<!--li class="mb-4">
							<a href="{base}/politique-de-confidentialite" class="hover:underline"
								>{capitalizeFirstLetter(m.PRIVACY_POLICY(), variables.DEFAULT_LANGUAGE)}</a
							>
						</li-->
						<li class="mb-4">
							<a
								href="{base()}/mentions-legales"
								class="hover:underline"
							>{capitalizeFirstLetter(m.LEGAL_NOTICES(), variables.DEFAULT_LANGUAGE)}</a>
						</li>
					</ul>
				</div>
			</div>
		</div>
		<hr class="my-6 sm:mx-auto lg:my-8 !border-t-2" />
		<!-- Row 2 -->
		<div class="flex justify-between items-center">
			<div class="text-sm">
				© {new Date().getFullYear()} 
				<a href="{base()}/" class="hover:underline">{page.data.organization.company_name}</a>
				.
			</div>
			<div class="flex space-x-6 justify-center">
				{#if page.data.organization?.contact?.socialnetworks}
				<SocialNetworks data={page.data.organization.contact.socialnetworks} appBar={true} />
				{/if}
				{#if variables.BLOG_URI}
				<BlogIconLink />
				{/if}
			</div>
		</div>
		<hr class="my-6 sm:mx-auto lg:my-8 !border-t-2" />
		<!-- Row 3 -->
		<div class="sm:flex sm:items-center sm:justify-between">
			<span class="text-sm sm:text-center"
				>Site propulsé par la solution Pluripro Web créée par <a href="https://medecinelibre.com" class="anchor">Médecine Libre</a>.
			</span>
			<!--div class="flex mt-4 space-x-6 sm:justify-center sm:mt-0">
				<SocialNetworks data={page.data.organization.contact.socialnetworks} appBar={true} />
				<BlogIconLink />
			</div-->
		</div>
	</div>
</footer>

<style lang="postcss">
	a {
		@apply !no-underline;
	}
</style>
