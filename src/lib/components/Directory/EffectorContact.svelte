<script lang="ts">
	import { page } from '$app/state';
	import { userRoles } from '#lib/auth/roles.ts';
	import { capitalizeFirstLetter } from '#lib/helpers/stringHelpers.ts';
	import Fa from 'svelte-fa';
	import { faEnvelope } from '@fortawesome/free-regular-svg-icons';
	import {
		faGlobe,
		faCircleNodes,
		faPhone,
		faMapLocationDot,
		faPenToSquare,
		faInfo,
		faLink
	} from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import Emails from '#lib/Email/Emails.svelte';
	import Phones from '#lib/Directory/Phone/Phones.svelte';
	import Address from '#lib/Directory/Address.svelte';
	import Websites from '#lib/Website/Websites.svelte';
	import { MapLibre, DefaultMarker } from 'svelte-maplibre';
	import '#lib/MapLibre/worker.ts';
	import { createContactMapData } from '#lib/components/Map/mapData.ts';
	import { hasCoordinates } from '#lib/components/Map/coordinates.ts';
	import { openStreetMap } from '#lib/MapLibre/style/openStreetMap.ts';
	import SoMed from '#lib/SoMed/SoMed.svelte';
	import Appointment from '#lib/components/Effector/Appointment/Appointments.svelte';
	import Schedules from '#lib/Schedule/Schedules.svelte';
	import Cost from '#lib/components/Effector/Cost/Cost.svelte';
	import Payment from '#lib/Addressbook/Payment/Payment.svelte';
	import FacilityLink from '#lib/Facility/FacilityLink.svelte';
	import Info from '#lib/components/Effector/Info/Info.svelte';
	import Avatar from '#lib/components/Effector/Avatar/Avatar.svelte';
	import Back from '#lib/components/Directory/Back.svelte';
	import Switch from '#lib/Switch/Switch.svelte';
	import CreatePhone from '#lib/Web/Phone/CreatePhone.svelte';
	import CreateEmail from '#lib/Web/Email/Create.svelte';
	import CreateWebsite from '#lib/Web/Website/Create.svelte';
	import CreateSoMed from '#lib/Web/SocialMedia/Create.svelte';
	import UpdateEffector from '#lib/Web/Effector/UpdateEffectorModal.svelte';
	import EntryToggleActive from '#lib/Web/Entry/EntryToggleActive.svelte';
	import EffectorTypeEdit from '#lib/Web/Entry/EffectorTypeEdit.svelte';
	import EntrySlugEdit from '#lib/Web/Entry/EntrySlugEdit.svelte';
	import EntryContactForm from '#lib/Messaging/EntryContactForm.svelte';
	import EntryDescription from '#lib/Web/Entry/EntryDescription.svelte';
	import Tag from '#lib/Tag/Tag.svelte';
	import { setEditMode, getEditMode, setEntryUid, setEffectorUid } from './context';
	import MembershipSection from '#lib/components/Directory/MembershipSection.svelte';
	import CreatorOwner from '#lib/Web/Users/CreatorOwner.svelte';
	import RedeemEmail from '#lib/Web/Entry/RedeemEmail.svelte';
	import EntryDirectories from '#lib/Web/Entry/EntryDirectories.svelte';
	import TagModal from '#lib/Web/Tag/TagModal.svelte';
	import AvatarUploadModal from '#lib/Web/Avatar/AvatarUploadModal.svelte';
	import { JsonView } from '@zerodevx/svelte-json-view';
	import Affiliates from '#lib/Facility/Affiliates.svelte';
	import EntryFacts from './EntryFacts.svelte';
	import CareSteps from './CareSteps.svelte';
	import EntryOffers from './EntryOffers.svelte';
	import EntryQuality from './EntryQuality.svelte';
	import { entryTitle } from './entryTitle.ts';
	import EntryRelated from './EntryRelated.svelte';
	import EntryCoverage from './EntryCoverage.svelte';
	import EntryManages from './EntryManages.svelte';
	import AccessControl from '#lib/Web/Entry/AccessControl.svelte';
	import type { Entry } from '#lib/store/directoryStoreInterface.ts';
	import type { EntryFull } from '#lib/store/directoryStoreInterface.ts';
	import type { UserWithRoles } from '#lib/Web/Users/ownerCreator.ts';
	let { data } = $props();
	const r = $derived(userRoles(page.data?.user?.role));
	const isAdmin = $derived(['superuser', 'administrator'].includes(page.data?.user?.role));

	let fullentry: EntryFull = $derived(data.fullentry);
	let memberships: Entry[] | null = $derived(data.memberships);
	// Resolved by the page's server load, not by the panel that shows them.
	let users: UserWithRoles[] = $derived(data.users ?? []);
	setEntryUid(data.fullentry.uid);
	setEffectorUid(data.fullentry.effector_uid);
	setEditMode();
	const editMode = getEditMode();
	const avatar = $derived(fullentry.avatar);
	const userUid = $derived(page.data?.user?.uid);
	const heading = $derived(
		entryTitle({ name: fullentry.name, label: fullentry.label, nature: fullentry.effector_type?.nature })
	);
	const canEdit = $derived(
		r.Admin || (r.Member && (fullentry.owner?.includes(userUid) || fullentry.creator?.includes(userUid)))
	);
</script>

<div class="grid grid-cols-1 space-y-4">
	{#if canEdit}
		<div
			id="sticky-banner"
			tabindex="-1"
			class="sticky top-0 right-10 w-full flex justify-end z-50 h-0 overflow-visible pt-2 pr-2"
		>
			<Switch icon={faPenToSquare} />
		</div>
	{/if}

	<div class="flex flex-wrap p-2 gap-10">
		<div class="flex flex-wrap-reverse justify-start lg:justify-end gap-4 lg:gap-8 min-w-0">
			<div class="grid grid-cols-1 items-start content-start gap-2 min-w-0 max-w-prose">
				<h2 class="h3 flex flex-wrap min-w-0 break-words place-items-center gap-4">
					<span class="min-w-0">
						{heading.title}{#if $editMode}<span class="ml-2 align-middle"><UpdateEffector data={fullentry} /></span>{/if}
					</span>
					{#if fullentry.active === false}
						<span class="badge variant-filled-error badge-sm" title={m.ENTRY_INACTIVE()}
							>{m.INACTIVE()}</span
						>
					{/if}
				</h2>
				{#if heading.subtitle}
					<p class="text-lg text-surface-700-200-token" data-testid="entry-full-name">{heading.subtitle}</p>
				{/if}
				<div class="flex flex-wrap items-center gap-2 min-w-0">
					<h3 class="h4 italic">{fullentry?.effector_type?.label}</h3>
					{#if $editMode}
						<EffectorTypeEdit
							entryUid={fullentry.uid}
							currentType={fullentry.effector_type}
							facilityUid={fullentry.facility?.uid}
							effectorUid={fullentry.effector_uid}
							active={fullentry.active !== false}
							permission={data.typeEdit}
						/>
					{/if}
				</div>
				<Tag data={fullentry?.tags} compact={false} />
				<EntryManages managed={fullentry.managed} />
				{#if $editMode}<TagModal tags={fullentry.tags} />{/if}
				<MembershipSection {memberships} editMode={$editMode} uid={fullentry.uid} />
			</div>
			<div class="flex-none space-y-2">
				{#if fullentry?.avatar}
					<Avatar {avatar} name={fullentry.name} size="lg" />
				{/if}
				{#if $editMode}
					<AvatarUploadModal
						entryUid={fullentry.uid}
						hasAvatar={!!fullentry?.avatar?.raw}
						access={fullentry?.avatar?.access ?? 'anonymous'}
					/>
				{/if}
			</div>
		</div>
	</div>
	<div class="grid grid-cols-1 lg:grid-cols-1 p-2 gap-4">
		{#if $editMode}<EntryQuality problems={data.quality ?? []} />{/if}
		<EntryDescription entryUid={fullentry.uid} description={fullentry.description} editMode={$editMode} />
		<EntryOffers offers={fullentry.offers} entryUid={fullentry.uid} editMode={$editMode} />
		<EntryFacts entry={fullentry} entryUid={fullentry.uid} editMode={$editMode} />
		<CareSteps levels={fullentry.care_levels} />
		<EntryRelated runBy={fullentry.run_by} services={fullentry.services} />
		{#if data.schedules?.length || $editMode}
			<Schedules data={data.schedules} entryUid={fullentry.uid} />
		{/if}
		{#if fullentry?.appointments?.length || $editMode}
			<div class="d-flex justify-content-between align-items-start">
				<Appointment data={fullentry.appointments} />
			</div>
		{/if}
		<EntryContactForm entryUid={fullentry.uid} editMode={$editMode} />
		{#if fullentry.phones?.length || $editMode}
			<div class="d-flex justify-content-between align-items-start">
				<div class="flex items-center py-2">
					<div class="w-9"><Fa icon={faPhone} size="sm" /></div>
					<div>
						<h4 class="h4 flex place-items-center gap-1">
							{capitalizeFirstLetter(m.PHONE())}
							{#if $editMode}<CreatePhone entry={fullentry.uid} />{/if}
						</h4>
					</div>
				</div>
				<div class="flex items-center p-1">
					<div class="w-9"></div>
					<div class="py-2 space-x-2">
						<Phones data={fullentry.phones} />
					</div>
				</div>
			</div>
		{/if}
		{#if fullentry.emails?.length || $editMode}
			<div class="d-flex justify-content-between align-items-start">
				<div class="flex items-center py-2">
					<div class="w-9"><Fa icon={faEnvelope} size="sm" /></div>
					<div>
						<h4 class="h4 flex place-items-center gap-1">
							Email{#if $editMode}<CreateEmail entry={fullentry.uid} />{/if}
						</h4>
					</div>
				</div>
				<div class="flex">
					<div class="w-9"></div>
					<div class="py-2">
						<Emails data={fullentry.emails} editMode={$editMode} />
					</div>
				</div>
			</div>
		{/if}

		{#if fullentry?.convention || fullentry?.carte_vitale != null || fullentry?.third_party_payers || $editMode}
			<div class="d-flex justify-content-between align-items-start">
				<Cost data={fullentry} />
			</div>
		{/if}
		{#if fullentry.payment_methods != null || $editMode}
			<div class="d-flex justify-content-between align-items-start">
				<Payment data={fullentry.payment_methods} editMode={$editMode} />
			</div>
		{/if}
		{#if fullentry.websites?.length || $editMode}
			<div class="d-flex justify-content-between align-items-start">
				<div class="flex items-center p-1">
					<div class="w-9"><Fa icon={faGlobe} size="sm" /></div>
					<div>
						<h4 class="h4 flex place-items-center gap-1">
							Web{#if $editMode}<CreateWebsite entry={fullentry.uid} />{/if}
						</h4>
					</div>
				</div>
				{#if fullentry.websites}
					<div class="flex p-1">
						<div class="w-9"></div>
						<div class="p-1 space-x-2">
							<Websites data={fullentry.websites} />
						</div>
					</div>
				{/if}
			</div>
		{/if}
		{#if fullentry.socialnetworks?.length || $editMode}
			<div class="d-flex justify-content-between align-items-start">
				<div class="flex items-center p-1">
					<div class="w-9"><Fa icon={faCircleNodes} /></div>
					<div>
						<h4 class="h4 flex items-center gap-1">
							{m.ADDRESSBOOK_SOMED()}{#if $editMode}<CreateSoMed entry={fullentry.uid} />{/if}
						</h4>
					</div>
				</div>
				{#if fullentry.socialnetworks}
					<div class="flex p-1">
						<div class="w-9"></div>
						<div class="p-1 space-x-2">
							<SoMed data={fullentry.socialnetworks} editMode={$editMode} appBar={false} />
						</div>
					</div>
				{/if}
			</div>
		{/if}
		{#if fullentry?.spoken_languages?.length || fullentry?.rpps || $editMode}
			<div class="d-flex justify-content-between align-items-start">
				<Info data={fullentry} />
			</div>
		{/if}
	</div>
	{#if fullentry.effector_type?.immaterial}
		<EntryCoverage coverage={fullentry.coverage} entryUid={fullentry.uid} editMode={$editMode} />
	{:else if fullentry.address}
		<div class="px-2">
			<div class="flex items-center p-1">
				<div class="w-9"><Fa icon={faMapLocationDot} size="sm" /></div>
				<div>
					<h4 class="h4">{capitalizeFirstLetter(m.ADDRESSBOOK_LOCATION())}</h4>
				</div>
			</div>
			<div class="flex p-1">
				<div class="w-9"></div>
				<div class="grid grid-cols-1 lg:grid-cols-2 gap-4 p-1">
					<div class="space-y-2">
						<FacilityLink data={fullentry.facility} />
						<Address data={fullentry.address} distance={false} />
					</div>
					{#if hasCoordinates(fullentry.address.latitude, fullentry.address.longitude)}
						{@const mapData = createContactMapData(fullentry.address, fullentry.facility.name)}
						<div class="h-56 w-64 lg:h-64 lg:w-96 p-2 z-0">
							<MapLibre
								center={mapData.lngLat}
								zoom={mapData.zoom}
								class="h-full"
								standardControls
								style={openStreetMap}
							>
								<DefaultMarker lngLat={mapData.lngLat} />
							</MapLibre>
						</div>
					{/if}
				</div>
			</div>
		</div>
	{/if}
	<Affiliates members={data.affiliates ?? []} />
	{#if r.Admin || fullentry.owner?.includes(page.data?.user?.uid)}
		<AccessControl access={fullentry.access} editMode={$editMode} />
	{/if}
	{#if isAdmin}
		<CreatorOwner owner={fullentry.owner} creator={fullentry.creator} {users} />
		<RedeemEmail data={fullentry} editMode={$editMode} />
	{/if}
	{#if $editMode && data.slugEdit?.allowed}
		<div class="d-flex justify-content-between align-items-start">
			<div class="flex items-center py-2">
				<div class="w-9"><Fa icon={faLink} size="sm" /></div>
				<div>
					<h4 class="h4 flex place-items-center gap-1">
						{m.ENTRY_SLUG_TITLE()}
						<EntrySlugEdit entryUid={fullentry.uid} slug={fullentry.entrySlug} permission={data.slugEdit} />
					</h4>
				</div>
			</div>
			<div class="flex items-start p-1">
				<div class="w-9"></div>
				<span class="break-all" data-testid="entry-slug">/e/{fullentry.entrySlug}</span>
			</div>
		</div>
	{/if}
	{#if isAdmin}
		<EntryDirectories data={fullentry} editMode={$editMode} />
	{/if}
	{#if $editMode}
		<div class="flex flex-row">
			<EntryToggleActive active={fullentry.active} />
		</div>
	{/if}
	<div class="flex flex-row-reverse">
		<Back />
	</div>
	{#if import.meta.env.DEV}
		<div>
			<JsonView json={data} depth={1} />
		</div>
	{/if}
</div>
