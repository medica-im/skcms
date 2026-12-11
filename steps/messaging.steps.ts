import { createBdd } from 'playwright-bdd';
import { test, expect } from './fixtures';
import { djangoShell } from './seed';
import { createSessionCookie, sessionCookieName, type TestRole } from '../tests/fixtures/session';

const { Given, When, Then, After } = createBdd(test);

/** What a scenario leaves behind, so the After hook can put it back. */
const own: { orgUid?: string; inboxUid?: string; touched: boolean } = { touched: false };

/** Rows these scenarios create are recognisable by this, and only by this. */
const E2E_HASH = 'e2e';
const E2E_MAIL = '@e2e.example.org';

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
Message.objects.filter(Q(ip_hash=${JSON.stringify(E2E_HASH)}) | Q(sender_email__endswith=${JSON.stringify(E2E_MAIL)})).delete()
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
		await form.locator('input[name="name"]').fill(name);
		await form.locator('input[name="email"]').fill(email);
		await form.locator('textarea[name="body"]').fill(body);
	}
);

When(
	'I write the message {string} with the phone {string}',
	async ({ page }, body: string, phone: string) => {
		const form = page.getByTestId('contact-form');
		await expect(page.getByTestId('contact-form-signed-in')).toBeVisible();
		await form.locator('input[name="phone"]').fill(phone);
		await form.locator('textarea[name="body"]').fill(body);
	}
);

When('I send the message', async ({ page }) => {
	const form = page.getByTestId('contact-form');
	const send = form.locator('button[type="submit"]');
	// The proof of work solves when a field is focused, and the button stays
	// off until it has: that is what makes the form safe to send.
	await expect(send).toBeEnabled({ timeout: 60_000 });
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
	await page.getByTestId('message-row').first().click();
	await expect(page.getByTestId('message-detail').getByTestId('message-meta')).toBeVisible();
});

Then(
	'the first message is from {string} and marked {word}',
	async ({ page }, name: string, state: string) => {
		const badge = page.getByTestId('message-row').first().getByTestId('sender-badge');
		await expect(badge).toContainText(name);
		await expect(badge).toHaveAttribute('data-verified', String(state === 'verified'));
		if (state === 'unverified') await expect(badge).toContainText('identité non vérifiée');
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
	await page.getByRole('button', { name: 'Supprimer' }).click();
});

Then('one message less is listed', async ({ page }) => {
	await expect(page.getByTestId('message-row')).toHaveCount(rowsBefore - 1);
});

Then('I read no inbox', async ({ page }) => {
	await expect(page.getByTestId('no-inbox')).toBeVisible();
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
