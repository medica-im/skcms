<script lang="ts">
	import { untrack } from 'svelte';
	import { SlideToggle } from '@skeletonlabs/skeleton';
	import Fa from 'svelte-fa';
	import { faCheck } from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import type { CardAddress, DirectorySettings } from '#lib/interfaces/v2/directory.ts';
	import { setCardDisplay, type DirectoryUpdateResult } from '../../../directory.remote';

	let { directory }: { directory: DirectorySettings } = $props();

	// Local so a refused change can be put back: the control moves on click,
	// before the server has answered.
	let cardAddress = $state<CardAddress>(untrack(() => directory.card_address));
	let navigation = $state(untrack(() => directory.list_navigation));
	let saving = $state(false);
	let addressResult = $state<DirectoryUpdateResult | undefined>();
	let navigationResult = $state<DirectoryUpdateResult | undefined>();
	let nameAndLabel = $state(untrack(() => directory.card_name_and_label));
	let nameAndLabelResult = $state<DirectoryUpdateResult | undefined>();
	// Disabled until hydrated: a click on a server-rendered control changes it
	// natively and no change event ever reaches the handler — shown changed,
	// never saved.
	let hydrated = $state(false);
	$effect(() => {
		hydrated = true;
	});

	async function send(change: {
		card_address?: CardAddress;
		list_navigation?: boolean;
		card_name_and_label?: boolean;
	}) {
		saving = true;
		try {
			return await setCardDisplay({ uid: directory.uid, ...change });
		} catch (e) {
			console.error('setCardDisplay failed', e);
			return { success: false, status: 0 };
		} finally {
			saving = false;
		}
	}

	async function chooseAddress(wanted: CardAddress) {
		const before = cardAddress;
		cardAddress = wanted;
		addressResult = undefined;
		addressResult = await send({ card_address: wanted });
		if (!addressResult.success) cardAddress = before;
	}

	async function saveNavigation() {
		const wanted = navigation;
		navigationResult = undefined;
		navigationResult = await send({ list_navigation: wanted });
		if (!navigationResult.success) navigation = !wanted;
	}

	async function saveNameAndLabel() {
		const wanted = nameAndLabel;
		nameAndLabelResult = undefined;
		nameAndLabelResult = await send({ card_name_and_label: wanted });
		if (!nameAndLabelResult.success) nameAndLabel = !wanted;
	}

	const choices: { value: CardAddress; label: () => string }[] = [
		{ value: 'link', label: () => m.DIRECTORIES_CARD_ADDRESS_LINK() },
		{ value: 'address', label: () => m.DIRECTORIES_CARD_ADDRESS_FULL() }
	];
</script>

<fieldset class="space-y-2" disabled={!hydrated || saving}>
	<legend class="font-semibold">{m.DIRECTORIES_CARD_ADDRESS()}</legend>
	<p class="text-surface-600-300-token">{m.DIRECTORIES_CARD_ADDRESS_HINT()}</p>
	<div class="flex flex-wrap items-center gap-x-6 gap-y-1">
		{#each choices as choice (choice.value)}
			<label class="flex min-h-11 items-center gap-2">
				<input
					class="radio"
					type="radio"
					name="card-address-{directory.uid}"
					value={choice.value}
					checked={cardAddress === choice.value}
					onchange={() => chooseAddress(choice.value)}
				/>
				<span>{choice.label()}</span>
			</label>
		{/each}
		{#if addressResult?.success}
			<span class="badge-icon variant-filled-success" data-testid="card-address-saved"
				><Fa icon={faCheck} /></span
			>
		{/if}
	</div>
	{#if addressResult && !addressResult.success}
		<p class="text-error-700-200-token" role="alert">{m.DIRECTORIES_SAVE_FAILED()}</p>
	{/if}
	{#if cardAddress === 'address'}
		<div class="flex items-center gap-2">
			<SlideToggle
				name="list-navigation-{directory.uid}"
				label={m.DIRECTORIES_LIST_NAVIGATION()}
				bind:checked={navigation}
				on:change={saveNavigation}
				disabled={!hydrated || saving}
				background="bg-surface-300 dark:bg-surface-600"
				active="bg-primary-500"
			>
				<span class="inline-flex min-h-11 items-center">{m.DIRECTORIES_LIST_NAVIGATION()}</span>
			</SlideToggle>
			{#if navigationResult?.success}
				<span class="badge-icon variant-filled-success" data-testid="list-navigation-saved"
					><Fa icon={faCheck} /></span
				>
			{/if}
		</div>
		{#if navigationResult && !navigationResult.success}
			<p class="text-error-700-200-token" role="alert">{m.DIRECTORIES_SAVE_FAILED()}</p>
		{/if}
	{/if}
</fieldset>

<fieldset class="space-y-2" disabled={!hydrated || saving}>
	<p class="text-surface-600-300-token">{m.DIRECTORIES_CARD_NAME_AND_LABEL_HINT()}</p>
	<div class="flex items-center gap-2">
		<SlideToggle
			name="card-name-and-label-{directory.uid}"
			label={m.DIRECTORIES_CARD_NAME_AND_LABEL()}
			bind:checked={nameAndLabel}
			on:change={saveNameAndLabel}
			disabled={!hydrated || saving}
			background="bg-surface-300 dark:bg-surface-600"
			active="bg-primary-500"
		>
			<span class="inline-flex min-h-11 items-center">{m.DIRECTORIES_CARD_NAME_AND_LABEL()}</span>
		</SlideToggle>
		{#if nameAndLabelResult?.success}
			<span class="badge-icon variant-filled-success" data-testid="card-name-and-label-saved"
				><Fa icon={faCheck} /></span
			>
		{/if}
	</div>
	{#if nameAndLabelResult && !nameAndLabelResult.success}
		<p class="text-error-700-200-token" role="alert">{m.DIRECTORIES_SAVE_FAILED()}</p>
	{/if}
</fieldset>
