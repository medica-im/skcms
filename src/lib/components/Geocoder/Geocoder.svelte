<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import * as m from '$msgs';
	import { faAddressCard } from '@fortawesome/free-regular-svg-icons';
	import Fa from 'svelte-fa';
	import DocsIcon from '#lib/Icon/Icon.svelte';
	import SelectAddress from '#lib/Web/SelectAddress.svelte';
	import { getAddressFeature, getGeoInputAddress } from '../Directory/context';
	import type { AddressFeature, FeatureCollection } from '#lib/store/directoryStoreInterface.ts';

	interface IsValid {
		geocoder: boolean
	}

	let {
		commune = null,
		departmentCode = null,
		placeholder = 'Adresse de l’usager',
		inputClass = $bindable(''),
		isValid = $bindable({geocoder: false}),
		limitToZip = true,
		notice = null
	}: {
		commune?: string | null;
		/** Tells apart communes sharing a name; BAN's `context` starts with it. */
		departmentCode?: string | null;
		placeholder?: string;
		inputClass?: string;
		isValid?: IsValid;
		limitToZip?: boolean;
		/** Said under the field once it has been clicked. */
		notice?: string | null;
	} = $props();

	let used = $state(false);

	let addressFeature = getAddressFeature();
	let inputAddress = getGeoInputAddress();

	type SelectOption = { value: AddressFeature; label: string };

	let addressOptions: SelectOption[] = $state([]);

	const options = {
		url: 'https://api-adresse.data.gouv.fr/search/?',
		minChar: 3,
		limit: 20,
		submitDelay: 300,
		includePosition: false,
		feedbackEmail: null // Set to null to remove feedback box
	};

	let visible = $derived(
		!$addressFeature && !($inputAddress == null) && $inputAddress.length > options.minChar
	);

	const getLabel = (address: AddressFeature) => {
		return `${address.properties.housenumber} ${address.properties.street}${commune ? '' : ' [' + address.properties.city + ']'}`;
	};

	function getAddressOptions(res: FeatureCollection) {
		if (!res || !res?.features?.length) {
			return [];
		}
		let _addressOptions = res.features
			.filter((e: AddressFeature) => {
				return e.properties.housenumber;
			})
			.filter((e: AddressFeature) => {
				return commune ? e.properties.city == commune : true;
			})
			.filter((e: AddressFeature) => {
				return departmentCode
					? e.properties.context?.startsWith(`${departmentCode},`)
					: true;
			})
			.filter((e: AddressFeature) => {
				if (limitToZip === false) {
					return true;
				} else {
					// startsWith, not `includes(postcode.substring(0, 2))`. The old form
					// was membership of a TRUNCATED string, so it only ever worked when
					// postal_codes held two-character department codes: with
					// santelyon3's production value of ['69003'], '69003'.substring(0,2)
					// is '69' and ['69003'].includes('69') is false, so every address
					// was discarded -- including 255 Rue Garibaldi at 69003, the
					// directory's own postcode. The request succeeded and the dropdown
					// stayed empty, which is indistinguishable from a broken geocoder.
					// A prefix match lets ['69'] and ['69003'] each mean what they look
					// like they mean, and stays a restriction: ['69003'] still excludes
					// 69007. Pinned in geocoderOptions.test.ts.
					return page.data?.directory?.postal_codes.length
						? page.data.directory.postal_codes.some((p: string) =>
								e.properties.postcode.startsWith(p)
							)
						: true;
				}
			})
			.map((e: AddressFeature) => {
				return { label: getLabel(e), value: e };
			});
		return _addressOptions;
	}

	function buildQueryString() {
		let params: object = getParams();
		let query_string = [];
		for (let key in params) {
			if (params[key as keyof object]) {
				query_string.push(
					encodeURIComponent(key) + '=' + encodeURIComponent(params[key as keyof object])
				);
			}
		}
		return query_string.join('&');
	}

	function getParams() {
		let params = {
			'q': `${$inputAddress} ${commune ?? ''}`,
			'limit': options.limit,
			'lat': null,
			'lon': null
		};
		return params;
	}

	// The address service is a public one we don't run (it answered 504 on
	// dev.unipa.fr, 29 Sep 2026). A failure is said under the field: an empty
	// list alone looks like a broken page.
	let unavailable = $state(false);

	async function fetchGeojson() {
		if ($addressFeature) {
			return;
		}
		if (!$inputAddress || $inputAddress.length < options.minChar) {
			return;
		}
		let url = options.url + buildQueryString();
		try {
			const res = await fetch(url, {
				method: 'GET',
				mode: 'cors'
			});
			if (!res.ok) {
				throw new Error(`Address service answered ${res.status}`);
			}
			const geojson = await res.json();
			addressOptions = getAddressOptions(geojson);
			unavailable = false;
		} catch (error) {
			console.warn('Address search failed:', error);
			addressOptions = [];
			unavailable = true;
		}
	}
	const addressFromUrl: AddressFeature | null = $derived.by(() => {
		const addressParam = page.url.searchParams.get('address');
		if (!addressParam) return null;
		return JSON.parse(addressParam);
	});

	$effect(() => {
		const feature = addressFromUrl;
		if (feature) {
			$addressFeature = feature;
			if (commune) {
				$inputAddress = feature.properties.name;
			} else {
				$inputAddress = `${feature.properties.name} [${feature.properties.city}]`;
			}
		}
	});

	function updateUrlWithAddress(feature: AddressFeature) {
		const url = new URL(page.url.href);
		url.searchParams.set('address', JSON.stringify(feature));
		goto(`${url.pathname}?${url.searchParams}`, { reset: false });
	}

	function handleClear() {
		$inputAddress = null;
		$addressFeature = null;
		const url = new URL(page.url.href);
		url.searchParams.delete('address');
		const newUrl = url.searchParams.toString() ? `${url.pathname}?${url.searchParams}` : url.pathname;
		goto(newUrl, { reset: false });
	}
</script>
<!--inputAddress:{$inputAddress}<br>
visible: {visible}<br>
{JSON.stringify(addressOptions)}<br>
$addressFeature: {JSON.stringify($addressFeature)}-->
<div class="input-group input-group-divider grid-cols-[auto_1fr_auto]">
	<div class="input-group-shim m-0"><Fa icon={faAddressCard} /></div>
	<input
		class="input {inputClass}"
		type="search"
		data-field="geocoder"
		autocomplete="off"
		disabled={Boolean($addressFeature)}
		{placeholder}
		onfocus={() => {
			used = true;
		}}
		onpointerdown={() => {
			used = true;
		}}
		oninput={() => {
			fetchGeojson();
		}}
		bind:value={$inputAddress}
		aria-label={m.ADDRESSBOOK_GEOCODER_ARIA_LABEL()}
	/>
	<button
		type="button"
		class="variant-filled-secondary"
		onclick={handleClear}
		aria-label={m.ADDRESSBOOK_CLEAR()}
		disabled={!$inputAddress}
	>
		<DocsIcon name="clear" width="w-5" height="h-5" />
	</button>
</div>
{#if notice && used}
	<p role="status" class="card variant-soft-warning p-3" data-testid="geocoder-notice">{notice}</p>
{/if}
{#if unavailable && $inputAddress}
	<p role="alert" class="text-sm text-error-700-200-token">{m.ADDRESSBOOK_GEOCODER_UNAVAILABLE()}</p>
{/if}
{#if visible}
	<SelectAddress {commune} {addressOptions} bind:addressFeature={$addressFeature} bind:inputClass bind:isValid onSelect={updateUrlWithAddress} />
{/if}

<style>
	/* clears the ‘X’ from Internet Explorer */
	input[type='search']::-ms-clear {
		display: none;
		width: 0;
		height: 0;
	}
	input[type='search']::-ms-reveal {
		display: none;
		width: 0;
		height: 0;
	}
	/* clears the ‘X’ from Chrome */
	input[type='search']::-webkit-search-decoration,
	input[type='search']::-webkit-search-cancel-button,
	input[type='search']::-webkit-search-results-button,
	input[type='search']::-webkit-search-results-decoration {
		display: none;
	}
</style>
