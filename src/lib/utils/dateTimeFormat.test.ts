/**
 * Dates in ordered lists, written for scanning: relative while recent
 * ("Il y a 5 minutes", "Aujourd’hui, 14:30", "Hier, 09:05"), absolute once
 * older ("24 oct. 2026"). The exact moment is always available in full, for a
 * tooltip. Built on Intl only, in the reader's locale.
 *
 * "Now" is passed in, so these tests do not depend on the clock; dates are
 * built in local time, as the formatter reads calendar days in local time.
 */
import { describe, it, expect } from 'vitest';
import { formatListDateTime, formatFullDateTime, formatDate, formatShortDateTime } from './dateTimeFormat';

const now = new Date(2026, 8, 28, 16, 0); // 28 Sep 2026, 16:00 local
const at = (d: number, h: number, m: number) => new Date(2026, 8, d, h, m).getTime();
const fr = (value: Parameters<typeof formatListDateTime>[0]) =>
	formatListDateTime(value, { locale: 'fr', now });

describe('formatListDateTime', () => {
	it('says "now" for the last minute', () => {
		expect(fr(now.getTime() - 20_000)).toBe('Maintenant');
	});

	it('counts minutes within the last hour', () => {
		expect(fr(now.getTime() - 5 * 60_000)).toBe('Il y a 5 minutes');
	});

	it('gives the time for earlier today', () => {
		expect(fr(at(28, 14, 30))).toBe('Aujourd’hui, 14:30');
	});

	it('gives the time for yesterday', () => {
		expect(fr(at(27, 9, 5))).toBe('Hier, 09:05');
	});

	it('gives the date for anything older', () => {
		expect(fr(new Date(2026, 9, 24, 10, 0).getTime() - 365 * 86_400_000)).toBe('24 oct. 2025');
		expect(fr(at(20, 11, 0))).toBe('20 sept. 2026');
	});

	it('gives the date for a date in the future beyond a minute', () => {
		expect(fr(at(30, 9, 0))).toBe('30 sept. 2026');
	});

	it('reads milliseconds, ISO strings and Dates alike', () => {
		const ms = at(28, 14, 30);
		expect(fr(new Date(ms).toISOString())).toBe('Aujourd’hui, 14:30');
		expect(fr(new Date(ms))).toBe('Aujourd’hui, 14:30');
	});

	it('is null when there is no date, for the caller to show a dash', () => {
		expect(fr(null)).toBeNull();
		expect(fr(undefined)).toBeNull();
	});

	it('follows the locale', () => {
		expect(formatListDateTime(now.getTime() - 5 * 60_000, { locale: 'en', now })).toBe(
			'5 minutes ago'
		);
		expect(formatListDateTime(at(27, 9, 5), { locale: 'en', now })).toMatch(
			/^Yesterday, 9:05\sAM$/
		);
	});
});

describe('formatFullDateTime', () => {
	it('writes the exact moment out, for the tooltip', () => {
		expect(formatFullDateTime(at(28, 14, 30), 'fr')).toBe('lundi 28 septembre 2026 à 14:30');
	});

	it('is null when there is no date', () => {
		expect(formatFullDateTime(null, 'fr')).toBeNull();
	});
});

/**
 * A day, in the organization's time zone rather than the machine's: SSR runs
 * in UTC, hydration in the reader's browser, and a post published just after
 * midnight in Paris would otherwise show the previous day, then flip.
 */
describe('formatDate', () => {
	const paris = { locale: 'fr', timeZone: 'Europe/Paris' };

	it('writes the day in full, in the locale', () => {
		expect(formatDate('2026-09-28T10:00:00.000+02:00', paris)).toBe('28 septembre 2026');
		expect(
			formatDate('2026-09-28T10:00:00.000+02:00', { locale: 'en', timeZone: 'Europe/Paris' })
		).toBe('September 28, 2026');
	});

	it('counts the day in the organization’s time zone, not the server’s', () => {
		// 00:30 in Paris is still the 27th in UTC.
		expect(formatDate('2026-09-27T22:30:00.000Z', paris)).toBe('28 septembre 2026');
		expect(
			formatDate('2026-09-27T22:30:00.000Z', { locale: 'fr', timeZone: 'America/Martinique' })
		).toBe('27 septembre 2026');
	});

	it('is null when there is no date', () => {
		expect(formatDate(null, paris)).toBeNull();
		expect(formatDate('', paris)).toBeNull();
	});
});


describe('formatShortDateTime', () => {
	const short = (value: Parameters<typeof formatShortDateTime>[0]) =>
		formatShortDateTime(value, { locale: 'fr', now });

	it('writes day, short month and time within the current year', () => {
		expect(short(new Date(2026, 11, 11, 14, 30).getTime())).toBe('11 déc., 14:30');
	});

	it('adds the year for another year, which the short form would otherwise hide', () => {
		expect(short(new Date(2025, 11, 11, 9, 5).getTime())).toBe('11 déc. 2025, 09:05');
	});

	it('is the same whether the day is today or not: no relative words', () => {
		expect(short(at(28, 14, 30))).toBe('28 sept., 14:30');
	});

	it('is nothing when there is no date', () => {
		expect(short(null)).toBeNull();
	});
});
