<script lang="ts">
	import { variables } from '$src/lib/utils/constants';
	import { popup } from '@skeletonlabs/skeleton';
	import Fa from 'svelte-fa';
	import { page } from '$app/state';
	import {
		faBars,
		faCaretDown,
		faInfo,
		faTimeline,
		faBookMedical,
		faHouse,
		faMapLocationDot,
		faAddressBook,
		faEnvelope,
		faBlog,
		faRightToBracket,
		faRightFromBracket,
		faUserPlus,
		faUser,
		faPersonChalkboard
	} from '@fortawesome/free-solid-svg-icons';
	import { menuNavCats } from '$var/variables.ts';
	import { barCategories } from './contactRail.ts';
	import ArchiveBadge from '#lib/ArchiveBadge/ArchiveBadge.svelte';

	const lang = variables.DEFAULT_LANGUAGE;
	function getNavGroups(id: string) {
		return menuNavCats.find((obj) => obj.id === id)?.list ?? [];
	}
</script>

{#each barCategories(menuNavCats) as navCat}
	<!-- trigger -->
	<button class="btn hover:variant-soft-primary" use:popup={{ event: 'click', target: navCat.id }}>
		<span>{navCat.title[lang as keyof object]}</span>
		<span class="opacity-50"><Fa icon={faCaretDown} /></span>
	</button>
	<!-- popup -->
	<!-- prettier-ignore -->
	<div class="card p-4 w-fit shadow-xl" data-popup="{navCat.id}">
        <nav class="list-nav">
            <ul>
                {#each getNavGroups(navCat.id) as navGroup}
				{#if getNavGroups(navCat.id).length > 0}
                <li class="font-bold">
                    {navGroup.title[lang]}
                </li>
				{/if}
                {#each navGroup.list.filter(e=>e.active != false) as { href, label, icon, preload, archive }}
                <li>
                    <a data-sveltekit-preload-data={preload ? preload:"hover"} {href} class={page.url.pathname + page.url.search === href ? 'variant-ringed-primary' : ''}>
                        <span class="w-6 text-center">
							{#if icon}
							<Fa icon={icon} />
							{/if}
						</span>
                        <span>{label}</span>
                        {#if archive}<ArchiveBadge />{/if}
                    </a>
                </li>
                {/each}
                {/each}
            </ul>
        </nav>
    </div>
{/each}
