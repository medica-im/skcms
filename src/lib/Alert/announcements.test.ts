/**
 * Which announcements a visitor sees: those whose dates include now, less the
 * ones they closed. The server and the browser decide alike, so a banner is
 * never painted and then removed.
 */
import { describe, expect, it } from 'vitest';
import { currentAnnouncements, type Announcement } from './announcements';

const announcement = (id: string, until: string, from?: string): Announcement => ({
	id,
	title: id,
	message: id,
	until: new Date(until),
	from: from ? new Date(from) : undefined
});

const now = new Date('2027-01-10T12:00:00+01:00');

describe('currentAnnouncements', () => {
	it('shows an announcement from its first instant until the instant before it ends', () => {
		const items = [announcement('open', '2027-02-19T00:00:00+01:00', '2027-01-10T12:00:00+01:00')];

		expect(currentAnnouncements(items, now, [])).toEqual(items);
		expect(currentAnnouncements(items, new Date('2027-02-19T00:00:00+01:00'), [])).toEqual([]);
	});

	it('hides an announcement before it starts', () => {
		const items = [announcement('later', '2027-06-01T00:00:00+02:00', '2027-03-01T00:00:00+01:00')];

		expect(currentAnnouncements(items, now, [])).toEqual([]);
	});

	it('shows an announcement without a start date until it ends', () => {
		const items = [announcement('no-start', '2027-02-19T00:00:00+01:00')];

		expect(currentAnnouncements(items, now, [])).toEqual(items);
	});

	it('hides an announcement the visitor closed', () => {
		const items = [announcement('closed', '2027-02-19T00:00:00+01:00')];

		expect(currentAnnouncements(items, now, ['closed'])).toEqual([]);
	});

	it('keeps the order the site gave', () => {
		const items = ['b', 'a', 'c'].map((id) => announcement(id, '2027-02-19T00:00:00+01:00'));

		expect(currentAnnouncements(items, now, ['a']).map(({ id }) => id)).toEqual(['b', 'c']);
	});
});
