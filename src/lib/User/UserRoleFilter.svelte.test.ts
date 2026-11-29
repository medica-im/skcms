/**
 * The role filter above the users list: one button per role the site's users hold, each with
 * its count, and "Tous", the chosen one pressed. Like the invitations' status filter, one tap,
 * never a menu. A role nobody holds is not offered (it would only lead to an empty list), unless
 * it is the current choice, so it can be undone.
 */
import { describe, it, expect, vi } from 'vitest';
import '../../app.postcss';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import UserRoleFilter from './UserRoleFilter.svelte';

const counts = {
	all: 15,
	superuser: 1,
	administrator: 3,
	staff: 6,
	registered: 5,
	anonymous: 0
} as const;

describe('UserRoleFilter', () => {
	it('offers everyone and each role held, with its count, in a labelled group', async () => {
		render(UserRoleFilter, { value: 'all', counts, onchange: () => {} });
		const group = page.getByRole('group', { name: 'Filtrer par rôle' });
		await expect.element(group).toBeVisible();
		for (const [label, count] of [
			['Tous', 15],
			['Super-utilisateur', 1],
			['Administrateur', 3],
			['Équipier', 6],
			['Utilisateur enregistré', 5]
		] as const) {
			await expect.element(group.getByRole('button', { name: `${label} ${count}` })).toBeVisible();
		}
	});

	it('does not offer a role nobody holds', async () => {
		render(UserRoleFilter, { value: 'all', counts, onchange: () => {} });
		await expect.element(page.getByRole('button', { name: /^Tous/ })).toBeVisible();
		expect(page.getByRole('button', { name: /^Anonyme/ }).elements()).toHaveLength(0);
	});

	it('keeps a role while it is the current choice, so it can be undone', async () => {
		render(UserRoleFilter, { value: 'anonymous', counts, onchange: () => {} });
		await expect
			.element(page.getByRole('button', { name: /^Anonyme/ }))
			.toHaveAttribute('aria-pressed', 'true');
	});

	it('marks the current choice as pressed, and only it', async () => {
		render(UserRoleFilter, { value: 'staff', counts, onchange: () => {} });
		await expect
			.element(page.getByRole('button', { name: /^Équipier/ }))
			.toHaveAttribute('aria-pressed', 'true');
		await expect
			.element(page.getByRole('button', { name: /^Tous/ }))
			.toHaveAttribute('aria-pressed', 'false');
	});

	it('reports the role chosen', async () => {
		const onchange = vi.fn();
		render(UserRoleFilter, { value: 'all', counts, onchange });
		await page.getByRole('button', { name: /^Administrateur/ }).click();
		expect(onchange).toHaveBeenCalledWith('administrator');
	});

	it('reports "all" when everyone is chosen', async () => {
		const onchange = vi.fn();
		render(UserRoleFilter, { value: 'staff', counts, onchange });
		await page.getByRole('button', { name: /^Tous/ }).click();
		expect(onchange).toHaveBeenCalledWith('all');
	});

	it('has buttons at least 44px high, for people on a phone', async () => {
		render(UserRoleFilter, { value: 'all', counts, onchange: () => {} });
		const box = (await page.getByRole('button', { name: /^Tous/ }).element()).getBoundingClientRect();
		expect(box.height).toBeGreaterThanOrEqual(44);
	});

	it('uses text of at least 16px', async () => {
		render(UserRoleFilter, { value: 'all', counts, onchange: () => {} });
		const button = await page.getByRole('button', { name: /^Tous/ }).element();
		expect(parseFloat(getComputedStyle(button).fontSize)).toBeGreaterThanOrEqual(16);
	});
});
