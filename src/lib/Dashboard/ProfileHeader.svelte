<script lang="ts">
	import { page } from '$app/state';
	import { roleLabel, roleVariant } from '#lib/roles.ts';
	import AvatarUploadModal from '#lib/Web/Avatar/AvatarUploadModal.svelte';
	import UserPicture from '#lib/User/UserPicture.svelte';
	import { pictureOf } from '#lib/User/picture.ts';

	const user = $derived(page.data.user);
	const session = $derived(page.data.session);
	const picture = $derived(pictureOf(user?.uploaded_picture, user?.picture ?? session?.user?.image));
	const role = $derived(user?.role);
</script>

<section class="card flex flex-wrap items-center gap-4 p-4" data-testid="profile-header">
	<!-- The picture and the name stay together; the photo button drops below them when
	     the row is too narrow, rather than squeezing the name to a column of letters. -->
	<div class="flex min-w-0 flex-1 basis-64 items-center gap-4">
		<UserPicture {picture} size="md" />
		<div class="min-w-0 space-y-2">
			<h1 class="h2 break-words" data-testid="profile-name">{user?.name || session?.user?.name}</h1>
			{#if role}
				<span
					class="inline-flex min-h-8 items-center rounded-token px-3 text-base {roleVariant(role)}"
					data-testid="profile-role">{roleLabel(role)}</span
				>
			{/if}
		</div>
	</div>
	<AvatarUploadModal target="user" hasAvatar={!!user?.uploaded_picture} />
</section>
