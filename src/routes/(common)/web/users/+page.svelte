<script lang="ts">
    import { page } from '$app/state';
    import { capitalizeFirstLetter } from '#lib/helpers/stringHelpers.ts';
    import { UserCard } from '#lib/User/index.ts';
    import { ORIGIN } from '#lib/utils/origin.ts';
    import ExportModeToggle from '#lib/components/ExportModeToggle/ExportModeToggle.svelte';
    import SortHeader from '#lib/components/Table/SortHeader.svelte';
    import SortSelect from '#lib/components/Table/SortSelect.svelte';
    import { sortByDateTime, type SortDirection } from '#lib/utils/dateTimeSort.ts';
    import UserRoleFilter from '#lib/User/UserRoleFilter.svelte';
    import {
        countByRole,
        filterUsers,
        roleFromParam,
        roleToParam,
        type RoleFilter
    } from '#lib/User/userFilter.ts';
    import { goto } from '$app/navigation';
    import * as m from '$msgs';
    import type { PageData } from './$types';

    let { data }: { data: PageData } = $props();
    let users = $derived(data.users);

    // The typed term stays on the page, like the invitations list's. The role is in
    // the address (?role=), so the back button, a reload and a shared link keep it.
    let searchTerm = $state('');
    const roleFilter = $derived(roleFromParam(page.url.searchParams.get('role')));
    const roleCounts = $derived(countByRole(users ?? []));

    async function setRoleFilter(filter: RoleFilter) {
        const url = new URL(page.url.href);
        const param = roleToParam(filter);
        if (param) url.searchParams.set('role', param);
        else url.searchParams.delete('role');
        await goto(url);
    }

    const filteredUsers = $derived(
        users ? filterUsers(users, { term: searchTerm, role: roleFilter }) : users
    );
    const filtering = $derived(searchTerm.trim() !== '' || roleFilter !== 'all');

    // Newest first, like the invitations: the API returns users in no order.
    let createdDirection = $state<SortDirection>('desc');
    let sortedUsers = $derived(
        filteredUsers ? sortByDateTime(filteredUsers, (u) => u.createdAt, createdDirection) : filteredUsers
    );

    const isSuperuser = $derived(page.data?.user?.role === 'superuser');
    const isAuthorized = $derived(
        isSuperuser || page.data?.user?.role === 'administrator'
    );

    let exportMode = $state(false);
    let selectedUids = $state<Set<string>>(new Set());
    let exporting = $state(false);

    // Export works on the users the list shows: what a filter hides is neither counted nor
    // sent, even if it was selected before the filter changed.
    const visibleUids = $derived((sortedUsers ?? []).map((u) => u.uid));
    const selectedVisible = $derived(visibleUids.filter((uid) => selectedUids.has(uid)));

    function updateSelectionForExportMode() {
        if (exportMode && users) {
            selectedUids = new Set(visibleUids);
        } else {
            selectedUids = new Set();
        }
    }

    function toggleAll() {
        if (!users) return;
        const next = new Set(selectedUids);
        if (allSelected) {
            for (const uid of visibleUids) next.delete(uid);
        } else {
            for (const uid of visibleUids) next.add(uid);
        }
        selectedUids = next;
    }

    function toggleUser(uid: string) {
        const next = new Set(selectedUids);
        if (next.has(uid)) {
            next.delete(uid);
        } else {
            next.add(uid);
        }
        selectedUids = next;
    }

    async function exportCsv() {
        if (selectedVisible.length === 0) return;
        exporting = true;
        try {
            const response = await fetch(`${ORIGIN}/api/v2/users/export/listmonk`, {
                credentials: 'include',
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ user_uids: selectedVisible })
            });
            if (!response.ok) {
                throw new Error(`Export failed: ${response.status}`);
            }
            const blob = await response.blob();
            const disposition = response.headers.get('Content-Disposition') ?? '';
            const match = disposition.match(/filename="?([^"]+)"?/);
            const filename = match?.[1] ?? 'listmonk_subscribers.csv';
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            a.click();
            URL.revokeObjectURL(url);
        } catch (error: any) {
            console.error('Export error:', error.message);
        } finally {
            exporting = false;
        }
    }

    let allSelected = $derived(
        visibleUids.length > 0 && selectedVisible.length === visibleUids.length
    );
</script>

<svelte:head>
    <title>{m.user_noun({ count: 2 })} - {capitalizeFirstLetter(page.data.organization?.formatted_name ?? '')}</title>
</svelte:head>

{#if isAuthorized}
    <div class="container mx-auto p-4">
        <header class="mb-6 flex items-center justify-between">
            <div>
                <h1 class="h1 mb-2">{m.user_noun({ count: 2 })}</h1>
                <p class="text-surface-600" data-testid="users-count">
                    {#if filtering}
                        {m.USERS_FILTERED_COUNT({ shown: sortedUsers?.length ?? 0, total: users?.length ?? 0 })}
                        {m.user_noun({ count: users?.length ?? 0 })}
                    {:else}
                        {users?.length ?? 0} {m.user_noun({ count: users?.length ?? 0 })}
                    {/if}
                </p>
            </div>
            {#if isSuperuser}
                <ExportModeToggle bind:checked={exportMode} onchange={updateSelectionForExportMode} />
            {/if}
        </header>

        <div class="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
            <input
                type="search"
                class="input min-h-11 w-full max-w-sm"
                aria-label="{m['INVITEE_COL_NAME']()} / {m['INVITEE_COL_EMAIL']()}"
                placeholder="{m['INVITEE_COL_NAME']()} / {m['INVITEE_COL_EMAIL']()}..."
                bind:value={searchTerm}
            />
            <UserRoleFilter value={roleFilter} counts={roleCounts} onchange={setRoleFilter} />
        </div>

        {#if exportMode}
            <div class="mb-4 flex items-center gap-4">
                <label class="flex items-center gap-2">
                    <input
                        type="checkbox"
                        class="checkbox"
                        checked={allSelected}
                        onchange={toggleAll}
                    />
                    <span class="text-sm font-semibold">
                        {allSelected ? m.USERS_DESELECT_ALL() : m.USERS_SELECT_ALL()}
                    </span>
                </label>
                <span class="text-sm text-surface-500">
                    {m.USERS_SELECTED_COUNT({ selected: selectedVisible.length, total: visibleUids.length })}
                </span>
                <button
                    class="btn variant-filled-primary ml-auto"
                    disabled={selectedVisible.length === 0 || exporting}
                    onclick={exportCsv}
                >
                    {exporting ? m.USERS_EXPORTING() : m.USERS_EXPORT_SELECTION({ count: selectedVisible.length })}
                </button>
            </div>
        {/if}

        <SortSelect
            value={createdDirection}
            options={[
                { value: 'desc', label: m.USER_SORT_NEWEST() },
                { value: 'asc', label: m.USER_SORT_OLDEST() }
            ]}
            onchange={(value) => (createdDirection = value as SortDirection)}
        />

        <!-- Column Headers (large screens only) -->
        <div class="hidden lg:grid lg:items-center lg:justify-items-start lg:gap-4 px-3 pb-2 text-sm font-semibold text-surface-500"
            class:lg:grid-cols-[40px_40px_1fr_1.5fr_150px_120px_36px]={exportMode}
            class:lg:grid-cols-[40px_1fr_1.5fr_150px_120px_36px]={!exportMode}
        >
            {#if exportMode}<span></span>{/if}
            <span></span>
            <span>{m['INVITEE_COL_NAME']()}</span>
            <span>{m['INVITEE_COL_EMAIL']()}</span>
            <span>{m['INVITEE_COL_ROLE']()}</span>
            <SortHeader
                label={m.INVITEE_COL_CREATED()}
                active={true}
                direction={createdDirection}
                onclick={() => (createdDirection = createdDirection === 'desc' ? 'asc' : 'desc')}
            />
            <span></span>
        </div>

        {#if users?.length && sortedUsers?.length === 0}
            <p class="mt-4 text-surface-600" data-testid="users-no-result">{m.USERS_NO_RESULT()}</p>
        {/if}

        <div class="grid grid-cols-1 gap-2">
            {#if sortedUsers}
                {#each sortedUsers as user (user.uid)}
                    {#if exportMode}
                        <!-- A label, and no link in the card: in export mode a click on the
                             row picks it rather than leaving the selection behind. -->
                        <label class="flex cursor-pointer items-center gap-2">
                            <input
                                type="checkbox"
                                class="checkbox flex-shrink-0"
                                checked={selectedUids.has(user.uid)}
                                onchange={() => toggleUser(user.uid)}
                            />
                            <div class="flex-1">
                                <UserCard {user} showLink={false} />
                            </div>
                        </label>
                    {:else}
                        <UserCard {user} />
                    {/if}
                {/each}
            {/if}
        </div>
    </div>
{:else}
    <div class="container mx-auto p-4">
        <div class="alert variant-filled-error">
            <p>{m.USERS_ACCESS_RESTRICTED()}</p>
        </div>
    </div>
{/if}
