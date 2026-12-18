/**
 * The preview of an invitation email. It opens on an example invitee so the
 * email is already readable, and renders again by itself whenever the name or
 * the address is changed -- an administrator should never have to find a
 * refresh button to see the effect of what was typed.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import '../../../../app.postcss';
import { render } from 'vitest-browser-svelte';
import { page, type Locator } from 'vitest/browser';
import TemplatePreview from './TemplatePreview.svelte';
import { previewEmailTemplate } from '../../../../emailTemplate.remote';

vi.mock('../../../../emailTemplate.remote', () => ({
	previewEmailTemplate: vi.fn()
}));

const draft = {
	subject: 'Invitation',
	body: '<p>{{ invitee_name }} {{ invitee_email }}</p>',
	body_text: '',
	content_type: 'html' as const
};

const example = { name: 'Camille Fontaine', email: 'camille.fontaine@example.org' };

const answer = (request: { invitee_name?: string; invitee_email?: string }) => ({
	success: true,
	status: 200,
	data: {
		subject: `Invitation ${request.invitee_email}`,
		text: `${request.invitee_name} ${request.invitee_email}`,
		html: `<p>${request.invitee_name} ${request.invitee_email}</p>`,
		problems: []
	}
});

const lastRequest = () => vi.mocked(previewEmailTemplate).mock.lastCall?.[0];
const name = () => page.getByRole('textbox', { name: 'Nom de la personne invitée' });
const email = () => page.getByRole('textbox', { name: 'Adresse e-mail de la personne invitée' });

/**
 * Fills `field` with `value` until `done` holds.
 *
 * Firefox keeps a single keyboard focus for content inside iframes across the
 * parallel test files, so under load a fill can lose its input event. fill is
 * safe to repeat: the same value changes no state, so it does not restart the
 * preview's 600 ms wait, which the interval outlasts.
 */
const fillUntil = (field: () => Locator, value: string, done: () => boolean) =>
	expect
		.poll(
			async () => {
				if (!done()) await field().fill(value);
				return done();
			},
			{ interval: 1000, timeout: 10_000 }
		)
		.toBe(true);

describe('TemplatePreview', () => {
	beforeEach(() => {
		vi.mocked(previewEmailTemplate).mockReset();
		vi.mocked(previewEmailTemplate).mockImplementation((async (request: any) =>
			answer(request)) as any);
	});

	it('opens on an example name and address, already rendered', async () => {
		await render(TemplatePreview, { draft, example });
		await expect.element(name()).toHaveValue('Camille Fontaine');
		await expect.element(email()).toHaveValue('camille.fontaine@example.org');
		await expect
			.poll(() => lastRequest(), { timeout: 5000 })
			.toMatchObject({
				invitee_name: 'Camille Fontaine',
				invitee_email: 'camille.fontaine@example.org'
			});
		await expect
			.element(page.getByTestId('preview-subject'))
			.toHaveTextContent('Invitation camille.fontaine@example.org');
	});

	it('renders again when the address is changed', async () => {
		await render(TemplatePreview, { draft, example });
		await expect.poll(() => lastRequest(), { timeout: 5000 }).toBeDefined();
		await fillUntil(
			email,
			'jean.dupont@example.fr',
			() => lastRequest()?.invitee_email === 'jean.dupont@example.fr'
		);
		await expect
			.element(page.getByTestId('preview-subject'))
			.toHaveTextContent('Invitation jean.dupont@example.fr');
	});

	it('follows the address while it is still being typed', async () => {
		await render(TemplatePreview, { draft, example });
		await expect.poll(() => lastRequest(), { timeout: 5000 }).toBeDefined();
		await fillUntil(email, 'jean.dupont', () => lastRequest()?.invitee_email === 'jean.dupont');
	});

	it('renders again when the name is changed', async () => {
		await render(TemplatePreview, { draft, example });
		await expect.poll(() => lastRequest(), { timeout: 5000 }).toBeDefined();
		await fillUntil(name, 'Jean Dupont', () => lastRequest()?.invitee_name === 'Jean Dupont');
	});

	it('falls back to the backend example when the address is emptied', async () => {
		await render(TemplatePreview, { draft, example });
		await expect.poll(() => lastRequest(), { timeout: 5000 }).toBeDefined();
		await fillUntil(email, '', () => lastRequest()?.invitee_email === undefined);
	});
});
