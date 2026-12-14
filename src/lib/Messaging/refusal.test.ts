/**
 * What a sender is told when the backend refuses their message. Each refusal
 * they can act on has its own words, tied to the field it belongs to; anything
 * else, including an answer that is not the backend's, is one general sentence,
 * so a failure is never silent and never shows a raw error.
 */
import { describe, expect, it } from 'vitest';
import { explain } from './refusal';

describe('a contact to correct', () => {
	it('says what is wrong with each field', () => {
		const result = explain(422, {
			code: 'contact',
			problems: [
				{ field: 'name', code: 'missing', suggestion: null },
				{ field: 'phone', code: 'invalid', suggestion: null }
			]
		});

		expect(result).toEqual({
			fields: { name: 'MESSAGING_FORM_ERROR_NAME_MISSING', phone: 'MESSAGING_FORM_ERROR_PHONE_INVALID' },
			suggestion: null,
			general: null
		});
	});

	it('offers the corrected address when the domain looks mistyped', () => {
		const result = explain(422, {
			code: 'contact',
			problems: [{ field: 'email', code: 'did_you_mean', suggestion: 'jean@gmail.com' }]
		});

		expect(result.fields.email).toBe('MESSAGING_FORM_ERROR_EMAIL_DID_YOU_MEAN');
		expect(result.suggestion).toBe('jean@gmail.com');
	});

	it('asks for an email or a phone when neither was given', () => {
		const result = explain(422, { code: 'contact', problems: [{ field: 'contact', code: 'missing', suggestion: null }] });

		expect(result.fields.contact).toBe('MESSAGING_FORM_ERROR_CONTACT_MISSING');
	});

	it('has a general sentence for a problem it has no words for', () => {
		const result = explain(422, { code: 'contact', problems: [{ field: 'email', code: 'new_kind', suggestion: null }] });

		expect(result.general).toBe('MESSAGING_FORM_ERROR_GENERIC');
	});
});

describe('a refusal that is not about the fields', () => {
	it.each([
		[422, 'body', 'MESSAGING_FORM_ERROR_BODY'],
		[400, 'altcha', 'MESSAGING_FORM_ERROR_ALTCHA'],
		[429, 'rate_limited', 'MESSAGING_FORM_ERROR_RATE_LIMITED'],
		[403, 'audience', 'MESSAGING_FORM_ERROR_AUDIENCE'],
		[404, 'inbox_closed', 'MESSAGING_FORM_ERROR_CLOSED'],
		[409, 'direct_messages_off', 'MESSAGING_FORM_ERROR_DIRECT_OFF']
	])('%i %s has its own sentence', (status, code, key) => {
		expect(explain(status, { code, problems: [] })).toEqual({ fields: {}, suggestion: null, general: key });
	});
});

describe('an answer that is not the backend’s', () => {
	it.each([[500, null], [502, 'Bad gateway'], [422, { detail: 'x' }], [0, undefined]])(
		'%s is the general sentence',
		(status, detail) => {
			expect(explain(status, detail as never).general).toBe('MESSAGING_FORM_ERROR_GENERIC');
		}
	);
});
