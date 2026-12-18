<script lang="ts">
	import { page } from '$app/state';
	import * as m from '$msgs';
	import Fa from 'svelte-fa';
	import { faPeopleGroup } from '@fortawesome/free-solid-svg-icons';
	import Types from '#lib/components/Directory/Types.svelte';
	import { cardCatEntries } from '#lib/components/Directory/directory.ts';
	import type { Entry } from '#lib/store/directoryStoreInterface.ts';

	let { members }: { members: Entry[] } = $props();

	const affiliates = $derived(members.length ? cardCatEntries(members, page.data.labels) : null);
</script>

{#if affiliates}
	<div class="d-flex justify-content-between align-items-start">
		<div class="flex items-center py-2">
			<div class="w-9"><Fa icon={faPeopleGroup} size="sm" /></div>
			<div>
				<h4 class="h4">{m.AFFILIATED_MEMBERS()}</h4>
			</div>
		</div>
		<div class="flex">
			<div class="w-9"></div>
			<div class="py-2">
				<Types
					data={affiliates}
					displayEntries={true}
				/>
			</div>
		</div>
	</div>
{/if}
