/**
 * An entry's address as the server prints it. "37300 Joué-lès-Tours" does not
 * say "Indre-et-Loire" to anyone, human or machine, who does not know that 37
 * is its number: the département is part of what a page says about where an
 * entry is.
 */
import { describe, it, expect } from 'vitest';
import { render } from 'svelte/server';
import Address from './Address.svelte';
import type { Address as AddressData } from '#lib/interfaces/facility.interface.ts';

const address = (overrides: Partial<AddressData> = {}) =>
	({
		street: '6bis Avenue Victor Hugo',
		building: null,
		geographical_complement: null,
		zip: '37300',
		city: 'Joué-lès-Tours',
		country: 'France',
		latitude: null,
		longitude: null,
		facility_uid: 'f1',
		...overrides
	}) as AddressData;

describe('Address on the server', () => {
	it('names the département under the commune', () => {
		const { body } = render(Address, {
			props: {
				data: address({ department: { code: '37', name: 'Indre-et-Loire' } }),
				distance: false
			}
		});
		expect(body).toMatch(/Joué-lès-Tours<\/b><\/div>[\s\S]*Indre-et-Loire/);
	});

	it('prints no empty line when the address has no département', () => {
		const { body } = render(Address, { props: { data: address(), distance: false } });
		expect(body.match(/<li>/g)).toHaveLength(2);
	});
});
