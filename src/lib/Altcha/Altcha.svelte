<script lang="ts">
	import type {} from 'altcha/types/svelte';
	import { onMount } from 'svelte';
	import { State } from 'altcha/types';

	let {
		name = 'altcha',
		verified = $bindable(false)
	}: {
		/** Name of the hidden field that carries the solved challenge in the form. */
		name?: string;
		verified?: boolean;
	} = $props();

	let widget: (HTMLElement & { reset: () => void }) | undefined = $state();

	onMount(() => {
		import('altcha');
		import('altcha/i18n/fr-fr');
	});

	/** A solved challenge is good for one post: ask for a new one after it was used. */
	export function reset() {
		verified = false;
		widget?.reset();
	}
</script>

<altcha-widget
	bind:this={widget}
	challenge="/api/v2/altcha/challenge"
	{name}
	auto="onfocus"
	language="fr-fr"
	configuration={JSON.stringify({ hideFooter: true })}
	style="
		--altcha-max-width: 100%;
		--altcha-checkbox-size: 28px;
		--altcha-border-radius: var(--theme-rounded-container);
	"
	onstatechange={(e) => (verified = e.detail.state === State.VERIFIED)}
></altcha-widget>
