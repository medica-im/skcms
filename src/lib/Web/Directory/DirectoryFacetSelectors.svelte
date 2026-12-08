<script lang="ts">
	import { untrack } from 'svelte';
	import { SlideToggle } from '@skeletonlabs/skeleton';
	import Fa from 'svelte-fa';
	import { faCheck } from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import {
		FACET_SELECTOR_NAMES,
		type DirectorySettings,
		type FacetSelectorName
	} from '#lib/interfaces/v2/directory.ts';
	import { setFacetSelectors, type DirectoryUpdateResult } from '../../../directory.remote';

	let { directory }: { directory: DirectorySettings } = $props();

	const LABELS: Record<FacetSelectorName, () => string> = {
		age: m.DIRECTORY_FACET_AGE,
		access: m.DIRECTORY_FACET_ACCESS,
		care_levels: m.DIRECTORY_FACET_CARE_LEVELS,
		audiences: m.DIRECTORY_FACET_AUDIENCES,
		free: m.DIRECTORY_FACET_FREE,
		anonymous: m.DIRECTORY_FACET_ANONYMOUS
	};

	// Local so a refused change can be put back: the toggle flips on click,
	// before the server has answered.
	let enabled = $state<FacetSelectorName[]>(untrack(() => [...directory.facet_selectors]));
	let saving = $state(false);
	let result = $state<DirectoryUpdateResult | undefined>();
	// Disabled until hydrated: a click on a server-rendered control changes it
	// natively and no change event ever reaches the handler — shown changed,
	// never saved.
	let hydrated = $state(false);
	$effect(() => {
		hydrated = true;
	});

	async function toggle(name: FacetSelectorName) {
		const before = enabled;
		const next = FACET_SELECTOR_NAMES.filter((each) =>
			each === name ? !before.includes(name) : before.includes(each)
		);
		enabled = next;
		result = undefined;
		saving = true;
		try {
			result = await setFacetSelectors({ uid: directory.uid, facet_selectors: next });
		} catch (e) {
			console.error('setFacetSelectors failed', e);
			result = { success: false, status: 0 };
		} finally {
			saving = false;
		}
		if (!result.success) enabled = before;
	}
</script>

<fieldset class="space-y-2" disabled={!hydrated || saving}>
	<legend class="font-semibold">{m.DIRECTORIES_FACET_SELECTORS()}</legend>
	<p class="text-surface-600-300-token">{m.DIRECTORIES_FACET_SELECTORS_HINT()}</p>
	<div class="flex flex-wrap items-center gap-x-6 gap-y-1">
		{#each FACET_SELECTOR_NAMES as name (name)}
			<SlideToggle
				name="facet-selector-{name}-{directory.uid}"
				label={LABELS[name]()}
				checked={enabled.includes(name)}
				on:change={() => toggle(name)}
				disabled={!hydrated || saving}
				background="bg-surface-300 dark:bg-surface-600"
				active="bg-primary-500"
			>
				<span class="inline-flex min-h-11 items-center">{LABELS[name]()}</span>
			</SlideToggle>
		{/each}
		{#if result?.success}
			<span class="badge-icon variant-filled-success" data-testid="facet-selectors-saved">
				<Fa icon={faCheck} />
			</span>
		{/if}
	</div>
	{#if result && !result.success}
		<p class="text-error-700-200-token" role="alert">{m.DIRECTORIES_SAVE_FAILED()}</p>
	{/if}
</fieldset>
