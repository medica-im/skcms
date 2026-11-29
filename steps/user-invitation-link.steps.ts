import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { test } from './fixtures';
import { seedInvitee, seedUser, removeInvitee, removeUser } from './seed';

const { Given, When, Then, After } = createBdd(test);

// "I am signed in with the role ..." is in common.steps.ts.

const NAME = 'Utilisateur invité e2e';

/** Per-scenario state: our user, our invitation, and where they are. */
const ctx: { userUid?: string; inviteeUid?: string } = {};

/**
 * A user of our own, as the site's test users are shared by every worker site and a scenario
 * that changed one of them would race the others.
 */
async function userFrom(baseURL: string, inviteeUid: string | null) {
	const { uid } = await seedUser({
		siteDomain: new URL(baseURL).hostname,
		name: NAME,
		inviteeUid
	});
	ctx.userUid = uid;
}

Given('a user who signed in with an invitation of this site', async ({ baseURL }) => {
	const { uid } = await seedInvitee({
		siteDomain: new URL(baseURL).hostname,
		name: 'Invitation e2e',
		redeemedAt: Date.now()
	});
	ctx.inviteeUid = uid;
	await userFrom(baseURL, uid);
});

Given('a user whose invitation has since been deleted', async ({ baseURL }) => {
	const { uid } = await seedInvitee({
		siteDomain: new URL(baseURL).hostname,
		name: 'Invitation e2e'
	});
	await userFrom(baseURL, uid);
	await removeInvitee(uid);
});

Given('a user with no recorded invitation', async ({ baseURL }) => {
	await userFrom(baseURL, null);
});

When("I open that user's page", async ({ page }) => {
	await page.goto(`/web/users/${ctx.userUid}`, { waitUntil: 'networkidle' });
	await expect(page.getByText(NAME).first()).toBeVisible({ timeout: 8_000 });
});

Then("the user's card links to that invitation", async ({ page }) => {
	const card = page.getByTestId('user-card');
	await expect(card.getByTestId('user-invitation-link')).toHaveAttribute(
		'href',
		new RegExp(`/web/invite/invitees/${ctx.inviteeUid}$`)
	);
	await expect(card.getByTestId('user-no-invitation')).toHaveCount(0);
});

Then("the user's card says no invitation was found", async ({ page }) => {
	const card = page.getByTestId('user-card');
	await expect(card.getByTestId('user-no-invitation')).toBeVisible();
	await expect(page.getByTestId('user-invitation-link')).toHaveCount(0);
});

When('I follow the link to the invitation', async ({ page }) => {
	await page.getByTestId('user-invitation-link').click();
});

Then("the invitation's page opens", async ({ page }) => {
	await expect(page).toHaveURL(new RegExp(`/web/invite/invitees/${ctx.inviteeUid}$`));
});

After({ tags: '@user-invitation-link' }, async () => {
	const { userUid, inviteeUid } = ctx;
	Object.assign(ctx, { userUid: undefined, inviteeUid: undefined });
	if (userUid) await removeUser(userUid);
	if (inviteeUid) await removeInvitee(inviteeUid);
});
