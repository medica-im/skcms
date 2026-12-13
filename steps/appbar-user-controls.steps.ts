import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { test } from './fixtures';

const { Then } = createBdd(test);

// "I am signed in with the role ..." lives in common.steps.ts, "I open {string}" in
// invitees-admin-only.steps.ts, "the screen is {int} px wide", "I open the account menu" and
// "the account menu offers to sign out" in mobile-menu.steps.ts: playwright-bdd shares every
// step across the suite, so they are not redefined here.

Then('the app bar has no sign out button of its own', async ({ page }) => {
	// The account button first, or "none" would pass on a page still loading.
	await expect(page.getByTestId('user-menu').locator('visible=true')).toBeVisible();
	// The sign-out form of the user menu is in the page, closed: only what shows is the bar's.
	await expect(page.locator('#shell-header form.signOutButton').locator('visible=true')).toHaveCount(0);
});
