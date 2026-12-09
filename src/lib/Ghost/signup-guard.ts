export const HONEYPOT_FIELD = 'website';

const GMAIL_DOMAINS = ['gmail.com', 'googlemail.com'];
const MAX_PLAUSIBLE_DOTS = 3;

export const isHoneypotFilled = (form: FormData): boolean =>
	String(form.get(HONEYPOT_FIELD) ?? '').trim() !== '';

/** Gmail ignores dots, so a bot can aim endless look-alike addresses at one inbox. */
export const isDottedGmail = (email: string): boolean => {
	const [name, domain] = email.toLowerCase().split('@');
	if (!name || !GMAIL_DOMAINS.includes(domain)) return false;
	const dots = name.split('+')[0].split('.').length - 1;
	return dots > MAX_PLAUSIBLE_DOTS;
};
