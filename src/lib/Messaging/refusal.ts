import type { Problem } from './types';

/** A key of messages/*.json: the component looks the words up, so they follow the language. */
export type MessageKey =
	| 'MESSAGING_FORM_ERROR_NAME_MISSING'
	| 'MESSAGING_FORM_ERROR_NAME_TOO_LONG'
	| 'MESSAGING_FORM_ERROR_CONTACT_MISSING'
	| 'MESSAGING_FORM_ERROR_EMAIL_INVALID'
	| 'MESSAGING_FORM_ERROR_EMAIL_NO_MAIL_DOMAIN'
	| 'MESSAGING_FORM_ERROR_EMAIL_DID_YOU_MEAN'
	| 'MESSAGING_FORM_ERROR_PHONE_INVALID'
	| 'MESSAGING_FORM_ERROR_BODY'
	| 'MESSAGING_FORM_ERROR_ALTCHA'
	| 'MESSAGING_FORM_ERROR_RATE_LIMITED'
	| 'MESSAGING_FORM_ERROR_AUDIENCE'
	| 'MESSAGING_FORM_ERROR_CLOSED'
	| 'MESSAGING_FORM_ERROR_DIRECT_OFF'
	| 'MESSAGING_FORM_ERROR_GENERIC';

export interface Explained {
	/** Words for the field each problem belongs to. */
	fields: Partial<Record<Problem['field'], MessageKey>>;
	/** The address the backend suggests, when the domain looks mistyped. */
	suggestion: string | null;
	/** A sentence for the whole form. */
	general: MessageKey | null;
}

const GENERIC: MessageKey = 'MESSAGING_FORM_ERROR_GENERIC';

const FIELD_PROBLEMS: Record<string, MessageKey> = {
	'name:missing': 'MESSAGING_FORM_ERROR_NAME_MISSING',
	'name:too_long': 'MESSAGING_FORM_ERROR_NAME_TOO_LONG',
	'contact:missing': 'MESSAGING_FORM_ERROR_CONTACT_MISSING',
	'email:invalid': 'MESSAGING_FORM_ERROR_EMAIL_INVALID',
	'email:no_mail_domain': 'MESSAGING_FORM_ERROR_EMAIL_NO_MAIL_DOMAIN',
	'email:did_you_mean': 'MESSAGING_FORM_ERROR_EMAIL_DID_YOU_MEAN',
	'phone:invalid': 'MESSAGING_FORM_ERROR_PHONE_INVALID'
};

const REFUSALS: Record<string, MessageKey> = {
	body: 'MESSAGING_FORM_ERROR_BODY',
	altcha: 'MESSAGING_FORM_ERROR_ALTCHA',
	rate_limited: 'MESSAGING_FORM_ERROR_RATE_LIMITED',
	audience: 'MESSAGING_FORM_ERROR_AUDIENCE',
	inbox_closed: 'MESSAGING_FORM_ERROR_CLOSED',
	direct_messages_off: 'MESSAGING_FORM_ERROR_DIRECT_OFF'
};

const isDetail = (detail: unknown): detail is { code: string; problems: Problem[] } =>
	typeof detail === 'object' &&
	detail !== null &&
	typeof (detail as { code?: unknown }).code === 'string' &&
	Array.isArray((detail as { problems?: unknown }).problems);

/** What to tell the sender of a refused message: `detail` is the body's `detail`. */
export function explain(_status: number, detail: unknown): Explained {
	const none: Explained = { fields: {}, suggestion: null, general: null };
	if (!isDetail(detail)) return { ...none, general: GENERIC };

	if (detail.code === 'contact') {
		const result: Explained = { ...none, fields: {} };
		for (const problem of detail.problems) {
			const key = FIELD_PROBLEMS[`${problem.field}:${problem.code}`];
			if (!key) {
				result.general = GENERIC;
				continue;
			}
			result.fields[problem.field] = key;
			if (problem.code === 'did_you_mean') result.suggestion = problem.suggestion;
		}
		return result;
	}
	return { ...none, general: REFUSALS[detail.code] ?? GENERIC };
}
