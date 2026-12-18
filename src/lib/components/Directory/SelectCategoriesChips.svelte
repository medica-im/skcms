<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { getSelectCategories } from './context';
	import { parseUidList } from './parseUidList.ts';
	import * as m from '$msgs';
	import Fa from 'svelte-fa';
	import { faCheck } from '@fortawesome/free-solid-svg-icons';
	import { uniq } from '#lib/utils/utils.ts';
	import type { Entry, CategorizedEntries, Type } from '#lib/store/directoryStoreInterface.ts';

	let { rCFFE }: { rCFFE: CategorizedEntries } = $props();

	const categories: Type[] = uniq(
		(page.data.entries ?? []).map((e: Entry) => e.effector_type)
	).sort(function (a: Type, b: Type) {
		return a.uid.localeCompare(b.uid);
	});

	let selectCategories = getSelectCategories();

	/** A chip's type, read from its own entries: their raw_label is the type's short label. */
	const typeOf = (c: string): Type | undefined => rCFFE.get(c)?.[0]?.effector_type;

	const categoryFromUrl: string = $derived.by(() => {
		const types = parseUidList(page.url.searchParams.get('types'));
		const effectorType = categories.find((e) => types.includes(e.uid));
		return effectorType?.name || '';
	});

	$effect(() => {
		$selectCategories = parseUidList(page.url.searchParams.get('types'));
	});

	function select(c: string): void {
		if (categoryFromUrl == c || c == '') {
			const url = new URL(page.url.href);
			url.searchParams.delete('types');
			const newUrl = url.searchParams.toString() ? `${url.pathname}?${url.searchParams}` : url.pathname;
			goto(newUrl, { reset: false });
		} else {
			let effectorType = typeOf(c);
			if (effectorType) {
				const url = new URL(page.url.href);
				url.searchParams.set('types', JSON.stringify([effectorType.uid]));
				goto(`${url.pathname}?${url.searchParams}`, { reset: false });
			}
		}
	}
</script>

<div class="flex flex-wrap gap-2 items-center text-surface-700">
	{#if !rCFFE}
		<div class="placeholder"></div>
	{:else}
		{#each [...rCFFE] as [c, value], index}
			<!-- prettier-ignore -->
			<button onclick={() => {
					select(c);
				}} tabindex={index+1}>
				<span
				role="button"
				class="chip {categoryFromUrl === c ? 'variant-filled' : 'variant-soft'}"
				data-testid="category-chip"
			>
				{#if categoryFromUrl === c}<span><Fa icon={faCheck} /></span>{/if}
				<span>{typeOf(c)?.raw_label ?? c}</span>
			</span>
			</button>
		{/each}
		{#if rCFFE.size > 1}
			<button
				onclick={() => {
					select('');
				}}
				tabindex={rCFFE.size}
			>
				<span
					role="button"
					class="chip {categoryFromUrl === '' ? 'variant-filled' : 'variant-soft'}"
					data-testid="category-chip-all"
				>
					{#if categoryFromUrl === ''}<span><Fa icon={faCheck} /></span>{/if}
					<span>{m.ADDRESSBOOK_CATEGORIES_ALL()}</span>
				</span>
			</button>
		{/if}
	{/if}
</div>
