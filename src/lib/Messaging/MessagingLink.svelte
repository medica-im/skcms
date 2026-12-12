<script lang="ts">
	import { onMount } from 'svelte';
	import Fa from 'svelte-fa';
	import { faInbox } from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import { base } from '#lib/utils/base.ts';
	import CountBadge from '#lib/components/Directory/CountBadge.svelte';
	import { refreshUnread, unread } from './unread.svelte.ts';

	onMount(refreshUnread);
</script>

<a
	class="btn min-h-11 variant-filled-primary"
	href="{base()}/web/messages"
	data-testid="messaging-link"
>
	<Fa icon={faInbox} />
	<span class="relative pr-4">{m.MESSAGING_MENU_MESSAGES()}<CountBadge count={unread.count} /></span>
</a>
