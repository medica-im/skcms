<script lang="ts">
	/**
	 * The role filter above the users list: a segmented control, one button per role the
	 * site's users hold with its count, and "Tous". One tap on every screen size, never a menu.
	 * A role nobody holds is left out, since choosing it would only empty the list; it stays
	 * while it is the current choice, so it can be undone. See UserRoleFilter.svelte.test.ts.
	 */
	import * as m from '$msgs';
	import { roleLabels } from '#lib/roles.ts';
	import { ROLES, type RoleFilter } from './userFilter';

	let {
		value,
		counts,
		onchange
	}: {
		value: RoleFilter;
		counts: Record<RoleFilter, number>;
		onchange: (filter: RoleFilter) => void;
	} = $props();

	const options = $derived([
		['all', m.USERS_FILTER_ALL()] as [RoleFilter, string],
		...ROLES.filter((role) => counts[role] > 0 || value === role).map(
			(role) => [role, roleLabels[role]] as [RoleFilter, string]
		)
	]);
</script>

<!-- A 2×2 grid on a narrow screen, where five buttons would wrap unevenly; one row from sm up. -->
<div
	class="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
	role="group"
	aria-label={m.USERS_FILTER_LABEL()}
>
	{#each options as [key, label] (key)}
		{@const pressed = value === key}
		<button
			type="button"
			class="btn min-h-11 gap-2 px-4 {pressed ? 'variant-filled-primary' : 'variant-soft-surface'}"
			aria-pressed={pressed}
			onclick={() => onchange(key)}
		>
			<span>{label}</span>
			<span class="badge {pressed ? 'variant-soft' : 'variant-filled-surface'}">{counts[key]}</span>
		</button>
	{/each}
</div>
