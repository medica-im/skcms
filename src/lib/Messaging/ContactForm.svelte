<script lang="ts">
	import { onMount } from 'svelte';
	import Fa from 'svelte-fa';
	import { faCircleCheck, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
	import * as m from '$msgs';
	import Altcha from '#lib/Altcha/Altcha.svelte';
	import { APP_URL } from '#lib/utils/appUrl.ts';
	import { HONEYPOT_FIELD } from '#lib/Ghost/signup-guard.ts';
	import { explain, type Explained, type MessageKey } from './refusal';

	let {
		inboxUid,
		signedIn = false,
		retentionMonths = null
	}: { inboxUid: string; signedIn?: boolean; retentionMonths?: number | null } = $props();

	const words: Record<MessageKey, (params: { suggestion: string }) => string> = {
		MESSAGING_FORM_ERROR_NAME_MISSING: () => m.MESSAGING_FORM_ERROR_NAME_MISSING(),
		MESSAGING_FORM_ERROR_NAME_TOO_LONG: () => m.MESSAGING_FORM_ERROR_NAME_TOO_LONG(),
		MESSAGING_FORM_ERROR_CONTACT_MISSING: () => m.MESSAGING_FORM_ERROR_CONTACT_MISSING(),
		MESSAGING_FORM_ERROR_EMAIL_INVALID: () => m.MESSAGING_FORM_ERROR_EMAIL_INVALID(),
		MESSAGING_FORM_ERROR_EMAIL_NO_MAIL_DOMAIN: () => m.MESSAGING_FORM_ERROR_EMAIL_NO_MAIL_DOMAIN(),
		MESSAGING_FORM_ERROR_EMAIL_DID_YOU_MEAN: (p) => m.MESSAGING_FORM_ERROR_EMAIL_DID_YOU_MEAN(p),
		MESSAGING_FORM_ERROR_PHONE_INVALID: () => m.MESSAGING_FORM_ERROR_PHONE_INVALID(),
		MESSAGING_FORM_ERROR_BODY: () => m.MESSAGING_FORM_ERROR_BODY(),
		MESSAGING_FORM_ERROR_ALTCHA: () => m.MESSAGING_FORM_ERROR_ALTCHA(),
		MESSAGING_FORM_ERROR_RATE_LIMITED: () => m.MESSAGING_FORM_ERROR_RATE_LIMITED(),
		MESSAGING_FORM_ERROR_AUDIENCE: () => m.MESSAGING_FORM_ERROR_AUDIENCE(),
		MESSAGING_FORM_ERROR_CLOSED: () => m.MESSAGING_FORM_ERROR_CLOSED(),
		MESSAGING_FORM_ERROR_GENERIC: () => m.MESSAGING_FORM_ERROR_GENERIC()
	};

	let name = $state('');
	let email = $state('');
	let phone = $state('');
	let body = $state('');
	let website = $state('');
	let emailConfirmed = $state(false);
	let verified = $state(false);
	let sending = $state(false);
	let sent = $state(false);
	let explained: Explained | null = $state(null);
	let altcha: Altcha | undefined = $state();
	let form: HTMLFormElement | undefined = $state();
	let shownAt = 0;

	onMount(() => {
		shownAt = performance.now();
	});

	const say = (key: MessageKey | undefined, suggestion = '') =>
		key ? words[key]({ suggestion }) : '';

	const canSend = $derived(verified && !sending && body.trim() !== '');

	async function send(event: SubmitEvent) {
		event.preventDefault();
		if (!canSend || !form) return;
		sending = true;
		explained = null;
		const payload = new FormData(form).get('altcha');
		try {
			const response = await fetch(`${APP_URL}/api/v2/messages`, {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
				body: JSON.stringify({
					inbox_uid: inboxUid,
					name: signedIn ? null : name,
					email: email || null,
					phone: phone || null,
					body,
					email_confirmed: emailConfirmed,
					altcha: typeof payload === 'string' ? payload : '',
					[HONEYPOT_FIELD]: website,
					elapsed_ms: Math.round(performance.now() - shownAt)
				})
			});
			if (response.ok) {
				sent = true;
			} else {
				const json = await response.json().catch(() => null);
				explained = explain(response.status, json?.detail);
			}
		} catch {
			explained = explain(0, null);
		} finally {
			// A solved challenge is good for one post.
			altcha?.reset();
			sending = false;
		}
	}

	function useSuggestion() {
		if (explained?.suggestion) email = explained.suggestion;
		explained = null;
	}

	function keepAddress() {
		emailConfirmed = true;
		explained = null;
	}

	function again() {
		body = '';
		sent = false;
	}
</script>

{#if sent}
	<div class="card variant-soft-success p-4 space-y-3" role="status" data-testid="contact-form-sent">
		<h3 class="h3 flex items-center gap-2">
			<Fa icon={faCircleCheck} />
			{m.MESSAGING_FORM_SENT_TITLE()}
		</h3>
		<p>{m.MESSAGING_FORM_SENT()}</p>
		<button type="button" class="btn min-h-11 variant-filled-primary" onclick={again}>
			{m.MESSAGING_FORM_SEND_ANOTHER()}
		</button>
	</div>
{:else}
	<form bind:this={form} class="card p-4 space-y-4" onsubmit={send} data-testid="contact-form">
		<h3 class="h3">{m.MESSAGING_FORM_TITLE()}</h3>

		{#if signedIn}
			<p data-testid="contact-form-signed-in">{m.MESSAGING_FORM_SIGNED_IN_AS()}</p>
		{:else}
			<label class="label">
				<span>{m.MESSAGING_FORM_NAME()}</span>
				<input
					class="input min-h-11 {explained?.fields.name ? 'input-error' : ''}"
					type="text"
					name="name"
					autocomplete="name"
					maxlength="100"
					required
					bind:value={name}
				/>
				{#if explained?.fields.name}
					<span class="text-error-700-200-token" role="alert">{say(explained.fields.name)}</span>
				{/if}
			</label>
		{/if}

		<p class="text-surface-700-200-token" data-testid="contact-hint">
			{signedIn ? m.MESSAGING_FORM_CONTACT_OPTIONAL() : m.MESSAGING_FORM_CONTACT_HINT()}
		</p>
		{#if explained?.fields.contact}
			<p class="text-error-700-200-token" role="alert">{say(explained.fields.contact)}</p>
		{/if}

		<label class="label">
			<span>{m.MESSAGING_FORM_EMAIL()}</span>
			<input
				class="input min-h-11 {explained?.fields.email ? 'input-error' : ''}"
				type="email"
				name="email"
				autocomplete="email"
				bind:value={email}
				oninput={() => (emailConfirmed = false)}
			/>
			{#if explained?.fields.email}
				<span class="text-error-700-200-token" role="alert"
					>{say(explained.fields.email, explained.suggestion ?? '')}</span
				>
			{/if}
		</label>
		{#if explained?.suggestion}
			<div class="flex flex-wrap gap-2">
				<button type="button" class="btn min-h-11 variant-filled-primary" onclick={useSuggestion}>
					{m.MESSAGING_FORM_USE_SUGGESTION()}
				</button>
				<button type="button" class="btn min-h-11 variant-ghost-surface" onclick={keepAddress}>
					{m.MESSAGING_FORM_KEEP_ADDRESS()}
				</button>
			</div>
		{/if}

		<label class="label">
			<span>{m.MESSAGING_FORM_PHONE()}</span>
			<input
				class="input min-h-11 {explained?.fields.phone ? 'input-error' : ''}"
				type="tel"
				name="phone"
				autocomplete="tel"
				bind:value={phone}
			/>
			{#if explained?.fields.phone}
				<span class="text-error-700-200-token" role="alert">{say(explained.fields.phone)}</span>
			{/if}
		</label>

		<label class="label">
			<span>{m.MESSAGING_FORM_BODY()}</span>
			<textarea
				class="textarea min-h-40"
				name="body"
				rows="6"
				maxlength="5000"
				required
				bind:value={body}
			></textarea>
		</label>

		<div class="absolute -left-[9999px]" aria-hidden="true">
			<label>
				Website
				<input type="text" name={HONEYPOT_FIELD} tabindex="-1" autocomplete="off" bind:value={website} />
			</label>
		</div>

		<Altcha bind:this={altcha} bind:verified />

		{#if explained?.general}
			<p class="flex items-start gap-2 text-error-700-200-token" role="alert" data-testid="contact-form-error">
				<span class="mt-1" aria-hidden="true"><Fa icon={faTriangleExclamation} /></span>
				<span>{say(explained.general)}</span>
			</p>
		{/if}

		<p class="text-surface-700-200-token" data-testid="contact-consent">
			{retentionMonths
				? m.MESSAGING_FORM_CONSENT_MONTHS({ months: retentionMonths })
				: m.MESSAGING_FORM_CONSENT()}
		</p>

		<button type="submit" class="btn min-h-11 variant-filled-primary" disabled={!canSend}>
			{sending ? m.MESSAGING_FORM_SENDING() : m.MESSAGING_FORM_SEND()}
		</button>
	</form>
{/if}
