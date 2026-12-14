import type { Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { test, expect } from './fixtures';
import { djangoShell } from './seed';
import { createSessionCookie, sessionCookieName, type TestRole } from '../tests/fixtures/session';

const { Given, When, Then, After } = createBdd(test);

/**
 * Acts, then looks for the sign that it was heard, until it was. A click or a keystroke before the
 * page hydrates reaches no handler, and toBeVisible / toBeEnabled are already true in that window.
 */
async function until(action: () => Promise<unknown>, probe: () => Promise<unknown>, timeout = 20_000) {
	await expect(async () => {
		await action();
		await probe();
	}).toPass({ timeout, intervals: [250, 500, 1_000] });
}

/** What a scenario typed into the contact form, typed again when the form is sent: before hydration it is lost. */
let typed: Record<string, string> = {};

/** What a scenario leaves behind, so the After hook can put it back. */
const own: { orgUid?: string; inboxUid?: string; touched: boolean; directOff?: boolean } = { touched: false };

/** Rows these scenarios create are recognisable by this, and only by this. */
const E2E_HASH = 'e2e';
const E2E_MAIL = '@e2e.example.org';
/** A visitor's address that a real mail domain can receive: the form refuses one it cannot. */
const E2E_VISITOR_MAIL = '.e2e@example.org';

async function api(
	baseURL: string,
	role: TestRole,
	method: string,
	path: string,
	body?: unknown
): Promise<Response> {
	const origin = new URL(baseURL).origin;
	return fetch(`${origin}/api/v2${path}`, {
		method,
		headers: {
			Accept: 'application/json',
			'Content-Type': 'application/json',
			Cookie: `${sessionCookieName(origin)}=${await createSessionCookie(role, origin)}`
		},
		body: body === undefined ? undefined : JSON.stringify(body)
	});
}

async function memberUid(baseURL: string, role: TestRole): Promise<string> {
	const response = await api(baseURL, 'administrator', 'GET', `/site-members?q=e2e-${role}`);
	const members = (await response.json()) as { uid: string; email: string }[];
	const found = members.find((m) => m.email === `e2e-${role}@example.test`);
	if (!found) throw new Error(`the ${role} test user is not a member of this site`);
	return found.uid;
}

async function configure(baseURL: string, changes: Record<string, unknown>) {
	own.touched = true;
	const response = await api(baseURL, 'administrator', 'PATCH', '/site-settings', changes);
	if (!response.ok) throw new Error(`PATCH /site-settings -> ${response.status}`);
	const settings = await (await api(baseURL, 'administrator', 'GET', '/site-settings')).json();
	own.inboxUid = settings.contact_inbox.uid;
	own.orgUid = settings.contact_inbox.org_uid;
}

After(async ({ baseURL }) => {
	if (!own.touched) return;
	await configure(baseURL, { contact_enabled: false, contact_readers: [] });
	await djangoShell(`
from django.db.models import Q
from messaging.models import Message
Message.objects.filter(Q(ip_hash=${JSON.stringify(E2E_HASH)}) | Q(sender_email__endswith=${JSON.stringify(E2E_MAIL)}) | Q(sender_email__endswith=${JSON.stringify(E2E_VISITOR_MAIL)})).delete()
Message.objects.filter(sender_user_uid__isnull=False, body__startswith="Bonjour, depuis mon compte").delete()
`);
	own.touched = false;
});

Given(
	"the site's contact form is open to {string}, read by the {string} test user",
	async ({ baseURL }, audience: string, role: string) => {
		await configure(baseURL, {
			contact_enabled: true,
			contact_audience: audience,
			contact_readers: [await memberUid(baseURL, role as TestRole)]
		});
	}
);

Given("the site's contact form is closed", async ({ baseURL }) => {
	await configure(baseURL, { contact_enabled: false });
});

async function seedMessage(
	baseURL: string,
	fields: { name: string; body: string; user?: { uid: string; role: string } }
) {
	const host = new URL(baseURL).hostname;
	await djangoShell(`
from messaging.models import Message
Message.objects.create(
    inbox_uid=${JSON.stringify(own.inboxUid)},
    org_uid=${JSON.stringify(own.orgUid)},
    origin_kind="site",
    origin={"site": ${JSON.stringify(host)}},
    sender_user_uid=${fields.user ? JSON.stringify(fields.user.uid) : 'None'},
    sender_role=${fields.user ? JSON.stringify(fields.user.role) : 'None'},
    sender_name=${JSON.stringify(fields.name)},
    sender_email="${fields.name.toLowerCase().replace(/\W+/g, '.')}${E2E_MAIL}",
    body=${JSON.stringify(fields.body)},
    links=[],
    ip_hash=${JSON.stringify(E2E_HASH)},
)
`);
}

Given(
	'a message from the visitor {string} saying {string}',
	async ({ baseURL }, name: string, body: string) => {
		await seedMessage(baseURL, { name, body });
	}
);

Given(
	'a message from the signed-in {string}, an {string}, saying {string}',
	async ({ baseURL }, name: string, role: string, body: string) => {
		await seedMessage(baseURL, { name, body, user: { uid: 'e2e-user', role } });
	}
);

When('I open the contact page', async ({ page }) => {
	await page.goto('/contact');
});

Then('the contact form is shown', async ({ page }) => {
	await expect(page.getByTestId('contact-form')).toBeVisible();
});

Then('the contact form is not shown', async ({ page }) => {
	await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
	await expect(page.getByTestId('contact-form')).toHaveCount(0);
});

When(
	'I fill in the contact form as {string} with the email {string} and the message {string}',
	async ({ page }, name: string, email: string, body: string) => {
		const form = page.getByTestId('contact-form');
		typed = { 'input[name="name"]': name, 'input[name="email"]': email, 'textarea[name="body"]': body };
		for (const [selector, value] of Object.entries(typed)) await form.locator(selector).fill(value);
	}
);

When(
	'I write the message {string} with the phone {string}',
	async ({ page }, body: string, phone: string) => {
		const form = page.getByTestId('contact-form');
		// A signed-in sender is not asked for a name: the account gives it.
		await expect(form.locator('input[name="name"]')).toHaveCount(0);
		// The phone is behind « Ajouter un e-mail ou un téléphone » for someone signed in.
		const phoneField = form.locator('input[name="phone"]');
		await until(
			async () => {
				if (!(await phoneField.isVisible())) await form.getByTestId('add-contact').click();
			},
			() => expect(phoneField).toBeVisible({ timeout: 2_000 })
		);
		typed = { 'input[name="phone"]': phone, 'textarea[name="body"]': body };
		for (const [selector, value] of Object.entries(typed)) await form.locator(selector).fill(value);
	}
);

When('I send the message', async ({ page }) => {
	const form = page.getByTestId('contact-form');
	const send = form.locator('button[type="submit"]');
	// The proof of work solves when a field is focused, and the button stays off until it has:
	// that is what makes the form safe to send. Typed again each time, so a field the page
	// lost while it hydrated is filled and focused once something is listening.
	await until(
		async () => {
			for (const [selector, value] of Object.entries(typed)) await form.locator(selector).fill(value);
		},
		() => expect(send).toBeEnabled({ timeout: 5_000 }),
		60_000
	);
	await send.click();
});

Then('I am told the message was sent', async ({ page }) => {
	await expect(page.getByTestId('contact-form-sent')).toBeVisible({ timeout: 30_000 });
});

Then('I am asked to give my name', async ({ page }) => {
	await expect(page.getByTestId('contact-form-sent')).toHaveCount(0);
	await expect(page.locator('input[name="name"]:invalid')).toHaveCount(1);
});

async function readerMessages(baseURL: string, role: TestRole) {
	const summaries = await (await api(baseURL, role, 'GET', '/me/inboxes')).json();
	const inbox = summaries.find((s: { inbox: { uid: string } }) => s.inbox.uid === own.inboxUid);
	if (!inbox) throw new Error(`the ${role} test user reads no inbox of this site`);
	return (await (await api(baseURL, role, 'GET', `/messages?inbox=${own.inboxUid}`)).json()) as {
		sender_user_uid: string | null;
		sender_name: string | null;
		sender_role: string | null;
		origin_kind: string;
		origin: { site?: string };
		body: string;
	}[];
}

Then(
	'the {string} test user finds that message from an unverified sender named {string}',
	async ({ baseURL }, role: string, name: string) => {
		const messages = await readerMessages(baseURL, role as TestRole);
		const message = messages.find((m) => m.sender_name === name);
		expect(message, `a message from ${name}`).toBeTruthy();
		expect(message!.sender_user_uid).toBeNull();
		expect(message!.sender_role).toBeNull();
		expect(message!.origin_kind).toBe('site');
		expect(message!.origin.site).toBe(new URL(baseURL).hostname);
	}
);

Then(
	'the {string} test user finds that message from a verified {string}',
	async ({ baseURL }, role: string, senderRole: string) => {
		const messages = await readerMessages(baseURL, role as TestRole);
		const message = messages.find((m) => m.body.startsWith('Bonjour, depuis mon compte'));
		expect(message, 'the signed-in message').toBeTruthy();
		expect(message!.sender_user_uid).not.toBeNull();
		expect(message!.sender_role).toBe(senderRole);
	}
);

When('I open my messages', async ({ page }) => {
	await page.goto('/web/messages');
});

When('I open the first message', async ({ page }) => {
	await until(
		() => page.getByTestId('message-row').first().click(),
		() => expect(page.getByTestId('message-detail').getByTestId('message-meta')).toBeVisible({ timeout: 2_000 })
	);
});

Then(
	'the first message is from {string} and marked {word}',
	async ({ page }, name: string, state: string) => {
		const badge = page.getByTestId('message-row').first().getByTestId('sender-badge');
		await expect(badge).toContainText(name);
		await expect(badge).toHaveAttribute('data-verified', String(state === 'verified'));
		if (state === 'unverified') await expect(badge).toContainText('non vérifiée');
	}
);

Then('the first message shows the role {string}', async ({ page }, role: string) => {
	await expect(page.getByTestId('message-row').first().getByTestId('sender-badge')).toContainText(role);
});

Then("it says it came from the site's contact page", async ({ page, baseURL }) => {
	await expect(page.getByTestId('message-row').first().getByTestId('message-origin')).toHaveText(
		`Page Contact de ${new URL(baseURL).hostname}`
	);
});

Then('I am warned the sender is not verified', async ({ page }) => {
	await expect(page.getByTestId('unverified-warning')).toBeVisible();
});

Then('the message shows when it was sent', async ({ page }) => {
	const date = page.getByTestId('message-detail').getByTestId('message-date');
	await expect(date).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}T/);
	await expect(date).not.toBeEmpty();
});

Then('the link {string} is shown but is not a link', async ({ page }, url: string) => {
	const detail = page.getByTestId('message-detail');
	await expect(detail.getByTestId('neutralized-link')).toHaveText(url);
	await expect(detail.locator(`a[href*="evil"]`)).toHaveCount(0);
});

Then('I am warned the message contains links', async ({ page }) => {
	await expect(page.getByTestId('link-warning')).toBeVisible();
});

let rowsBefore = 0;

When('I delete it and confirm', async ({ page }) => {
	rowsBefore = await page.getByTestId('message-row').count();
	page.once('dialog', (dialog) => dialog.accept());
	await page.getByTestId('message-detail').getByRole('button', { name: 'Supprimer' }).click();
});

Then('one message less is listed', async ({ page }) => {
	await expect(page.getByTestId('message-row')).toHaveCount(rowsBefore - 1);
});

Then("no folder of the site's messages is offered", async ({ page }) => {
	// Everyone signed in has their direct messages, so the list itself is there: only the site's folders are not.
	await expect(page.getByTestId('folder-column').getByTestId('folder-contact')).toHaveCount(0);
	await expect(page.getByTestId('folder-column').getByTestId('folder-fiches')).toHaveCount(0);
});

When('I open the messaging settings', async ({ page }) => {
	await page.goto('/web/settings');
});

Then('the activity lists the message', async ({ page }) => {
	await expect(page.getByTestId('messaging-activity').locator('tbody tr').first()).toBeVisible();
});

Then(
	'the page shows neither {string} nor {string}',
	async ({ page }, first: string, second: string) => {
		const body = page.locator('body');
		await expect(body).not.toContainText(first);
		await expect(body).not.toContainText(second);
	}
);

Then('the notification choice is not in the list', async ({ page }) => {
	await expect(page.getByTestId('message-list')).toBeVisible();
	await expect(page.getByTestId('messaging-app').getByRole('checkbox')).toHaveCount(0);
});

/** On a phone the column is hidden and the drawer holds the same folders: only the visible one is meant. */
const folder = (page: Page, key: string) => page.getByTestId(`folder-${key}`).locator('visible=true');

When('I open the settings folder', async ({ page }) => {
	await folder(page, 'settings').click();
	await expect(page.getByTestId('personal-settings')).toBeVisible();
});

const directSettings = (page: Page) => page.getByTestId('personal-settings').getByTestId('settings-direct');

Then('direct messages are on and emailed to me', async ({ page }) => {
	await expect(directSettings(page).getByTestId('direct-enabled')).toBeChecked();
	await expect(directSettings(page).getByTestId('notify-email')).toBeChecked();
});

Then('I can choose whether that email includes the message', async ({ page }) => {
	await expect(directSettings(page).getByTestId('notify-with-body')).toBeVisible();
});

When('I turn direct messages off', async ({ page }) => {
	own.directOff = true;
	const toggle = directSettings(page).getByTestId('direct-enabled');
	// Enabled only once hydrated: before that a click flips the box and nothing is saved.
	await expect(toggle).toBeEnabled();
	const saved = page.waitForResponse(
		(r) => r.request().method() === 'POST' && r.url().includes('/_app/remote/')
	);
	await toggle.click();
	await saved;
	await expect(toggle).not.toBeChecked();
});

Then('no email choice for direct messages is offered', async ({ page }) => {
	await expect(directSettings(page).getByTestId('direct-off-help')).toBeVisible();
	await expect(directSettings(page).getByTestId('notify-email')).toHaveCount(0);
});

Then('the messaging says direct messages are off and leads to the settings', async ({ page }) => {
	const note = page.getByTestId('direct-off-note');
	await expect(note).toBeVisible();
	await note.getByRole('link', { name: 'Réglages' }).click();
	await expect(page.getByTestId('personal-settings')).toBeVisible();
	await expect(page.getByTestId('direct-off-note')).toHaveCount(0);
});

Then('I cannot start a new message', async ({ page }) => {
	await expect(page.getByTestId('personal-settings')).toBeVisible();
	await expect(page.getByTestId('compose-open')).toHaveCount(0);
});

/** The staff test user is shared by every scenario: one that turned direct messages off turns them back on. */
After(async ({ baseURL }) => {
	if (!own.directOff) return;
	own.directOff = false;
	await api(baseURL, 'staff', 'PATCH', '/me/direct-inbox', { enabled: true });
});

Given('I use a phone', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
});

When('I tap the first message', async ({ page }) => {
	await until(
		() => page.getByTestId('message-row').first().click(),
		() => expect(page.getByTestId('message-detail').getByTestId('back-to-list')).toBeVisible({ timeout: 2_000 })
	);
});

Then('the message stays open', async ({ page }) => {
	await expect(page.getByTestId('message-detail').getByTestId('back-to-list')).toBeVisible();
	// The tap marks it seen and reloads the list behind it: wait that out, then look again.
	await page.waitForTimeout(3_000);
	await expect(page.getByTestId('message-detail').getByTestId('back-to-list')).toBeVisible();
	await expect(page.getByTestId('message-list')).toBeHidden();
});

When('I press the arrow to go back', async ({ page }) => {
	await page.getByTestId('back-to-list').click();
});

When("I press the phone's back button", async ({ page }) => {
	await page.waitForTimeout(3_000);
	await page.goBack();
});

Then('the list is shown again', async ({ page }) => {
	await expect(page.getByTestId('message-list')).toBeVisible();
	await expect(page.getByTestId('back-to-list')).toBeHidden();
});

Then('I am still on my messages', async ({ page }) => {
	await expect(page).toHaveURL(/\/web\/messages/);
});

When('I open the Indésirables of the contact page', async ({ page }) => {
	await folder(page, 'contact-unwanted').click();
	await expect(page).toHaveURL(/folder=contact&unwanted=1/);
});

When('I open all the messages', async ({ page }) => {
	await folder(page, 'all').click();
});

When('I open the folders', async ({ page }) => {
	await until(
		() => page.getByTestId('folders-open').click(),
		() => expect(page.getByTestId('folder-drawer')).toBeVisible({ timeout: 2_000 })
	);
});

Then('the folders are closed', async ({ page }) => {
	await expect(page.getByTestId('folder-drawer')).toHaveCount(0);
});

Then('I am told what lands there', async ({ page }) => {
	await expect(page.getByTestId('messaging-app')).toContainText('Messages retenus automatiquement');
});

Then('everything is listed again', async ({ page }) => {
	await expect(page).not.toHaveURL(/folder=/);
	await expect(page.getByTestId('messaging-app')).not.toContainText('Messages retenus automatiquement');
});
