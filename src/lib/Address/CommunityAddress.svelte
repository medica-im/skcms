<script lang="ts">
	import Fa from 'svelte-fa';
	import {
		faMobileScreen,
		faPhone,
		faFax,
		faMapLocationDot,
		faLocationDot
	} from '@fortawesome/free-solid-svg-icons';
	import Distance from '#lib/Directory/Distance.svelte';
	import { osmUrl } from './osmUrl.ts';
	/** `navigation`: the OSM and Google Maps buttons, a setting of the directory the card belongs to. */
	let { data, navigation = false }: { data: any; navigation?: boolean } = $props();
</script>

<ul class="list">
	{#if data.building}
		<li>{data.building}</li>
	{/if}
	<li>{data.street || 'MISSING ADDRESS FIELD: STREET'}</li>
	{#if data.geographical_complement}
		<li>({data.geographical_complement})</li>
	{/if}
	<li>
		<div class="flex">
			<div>{data.zip || 'MISSING ADDRESS FIELD: ZIP'}</div>
			<div>&nbsp;</div>
			<div><b>{data.city || 'MISSING ADDRESS FIELD: CITY'}</b></div>
		</div>
	</li>
	{#if data.latitude && data.longitude}
		<li>
			<div>
				<Distance uid={data.facility_uid} />
			</div>
		</li>
		{#if navigation}
		<li>
			<div class="flex space-x-4">
				<div>
					<a
						href={osmUrl(data)} class="unstyled relative z-10">
							<button type="button" class="btn variant-filled btn-sm">
							<span><Fa icon={faMapLocationDot} size="xs" /></span><span>OSM</span></button>
							</a>
				</div>
			</div>
			<div class="flex space-x-4">
				<div>
					<a
						href="http://www.google.com/maps/place/{data.latitude},{data.longitude}"
						class="relative z-10">
						<button type="button" class="btn variant-filled btn-sm">
						<span><Fa icon={faLocationDot} size="xs" /></span><span>Google Maps</span>
						</button>
						</a
					>
				</div>
			</div>
		</li>
		{/if}
	{/if}
</ul>
