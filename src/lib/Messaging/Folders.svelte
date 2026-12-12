<script lang="ts">
	import Fa from 'svelte-fa';
	import {
		faEnvelope,
		faGear,
		faInbox,
		faPaperPlane,
		faTriangleExclamation,
		faAddressBook,
		faUser
	} from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import type { Folder, FolderKey } from './folders';
	import { folderWords } from './folderWords';

	let { folders, onpick }: { folders: Folder[]; onpick?: (href: string) => void } = $props();

	const icons: Record<FolderKey, typeof faInbox> = {
		all: faInbox,
		contact: faEnvelope,
		fiches: faAddressBook,
		directs: faUser,
		sent: faPaperPlane,
		settings: faGear
	};

	const boxes = $derived(folders.filter((folder) => !folder.own));
	const own = $derived(folders.filter((folder) => folder.own));
</script>

{#snippet entry(folder: Folder)}
	<li>
		<a
			class="flex min-h-11 items-center gap-2 rounded-token pr-3 {folder.depth ? 'pl-10' : 'pl-3'} {folder.current
				? 'variant-soft-primary font-semibold'
				: 'hover:bg-surface-500/10'}"
			href={folder.href}
			aria-current={folder.current ? 'page' : undefined}
			data-testid="folder-{folder.key}{folder.unwanted ? '-unwanted' : ''}"
			onclick={(event) => {
				if (!onpick) return;
				event.preventDefault();
				onpick(folder.href);
			}}
		>
			<Fa icon={folder.unwanted ? faTriangleExclamation : icons[folder.key]} fw />
			<span class="min-w-0 flex-1 truncate">{folder.unwanted ? m.MESSAGING_FOLDER_UNWANTED() : folderWords[folder.key]()}</span>
			{#if folder.count}
				<span class="font-semibold" data-testid="folder-count">{folder.count}</span>
			{/if}
		</a>
	</li>
{/snippet}

<nav aria-label={m.MESSAGING_FOLDERS()} data-testid="folders">
	<ul class="space-y-0.5">
		{#each boxes as folder (`${folder.key}${folder.unwanted}`)}
			{@render entry(folder)}
		{/each}
	</ul>
	<hr class="my-2 border-surface-500/20" />
	<ul class="space-y-0.5">
		{#each own as folder (folder.key)}
			{@render entry(folder)}
		{/each}
	</ul>
</nav>
