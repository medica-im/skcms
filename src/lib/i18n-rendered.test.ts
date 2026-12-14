import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as m from '$msgs';

/**
 * Every message as paraglide compiles it, rendered in both languages.
 *
 * src/lib/i18n-messages.test.ts reads the catalogues; this reads what the app calls. A change
 * of paraglide (its compiler, its plural rules, how it fills a placeholder) changes the
 * rendered text without touching messages/*.json, and only the messages some component test
 * happens to open would notice. The rendering of all of them is kept in a snapshot: a
 * difference is read and explained, never re-recorded to make it pass.
 *
 * Placeholders are filled with «their name», so the snapshot shows where each goes. A plural
 * is rendered for 0, 1 and 2.
 */

type Variants = { declarations?: string[] }[];
type Catalogue = { [key: string]: string | Variants | Catalogue };

const DIR = new URL('../../messages/', import.meta.url).pathname;
const LOCALES = ['fr', 'en'] as const;
const COUNTS = [0, 1, 2];

const fr = JSON.parse(readFileSync(`${DIR}fr.json`, 'utf8')) as Catalogue;

/** Each message of the catalogue under the name the compiled module exports it by: a group's are dotted. */
function flatten(catalogue: Catalogue, prefix = '', flat = new Map<string, string | Variants>()) {
	for (const [key, value] of Object.entries(catalogue)) {
		if (key.startsWith('$')) continue;
		if (typeof value === 'string' || Array.isArray(value)) flat.set(`${prefix}${key}`, value);
		else flatten(value, `${prefix}${key}.`, flat);
	}
	return flat;
}

/** The names a message is given: its {placeholders}, or a variant message's inputs. */
function inputsOf(message: string | Variants): string[] {
	if (typeof message === 'string') return [...message.matchAll(/\{(\w+)\}/g)].map((found) => found[1]);
	return message.flatMap((variant) =>
		(variant.declarations ?? [])
			.map((declaration) => /^input (\w+)$/.exec(declaration)?.[1])
			.filter((name): name is string => !!name)
	);
}

type Rendered = string | Record<string, string>;
const messages = flatten(fr);
const compiled = m as unknown as Record<string, (inputs?: object, options?: { locale: string }) => string>;

function render(key: string, locale: string): Rendered {
	const inputs = inputsOf(messages.get(key)!);
	const filled = Object.fromEntries(inputs.map((name) => [name, `«${name}»`]));
	if (!inputs.includes('count')) return compiled[key](filled, { locale });
	return Object.fromEntries(COUNTS.map((count) => [count, compiled[key]({ ...filled, count }, { locale })]));
}

const rendered = Object.fromEntries(
	[...messages.keys()]
		.sort()
		.map((key) => [key, Object.fromEntries(LOCALES.map((locale) => [locale, render(key, locale)]))])
);

const texts = (value: Rendered) => (typeof value === 'string' ? [value] : Object.values(value));

describe('every compiled message', () => {
	it('is exported for each message of the catalogue', () => {
		expect([...messages.keys()].filter((key) => typeof compiled[key] !== 'function')).toEqual([]);
	});

	it('renders some text in both languages, with every placeholder filled', () => {
		const wrong = Object.entries(rendered).flatMap(([key, byLocale]) =>
			Object.entries(byLocale).flatMap(([locale, value]) =>
				texts(value)
					.filter((text) => !text.trim() || /\{\w+\}/.test(text))
					.map((text) => `${key} (${locale}): ${JSON.stringify(text)}`)
			)
		);
		expect(wrong).toEqual([]);
	});

	it('renders as it did', async () => {
		await expect(`${JSON.stringify(rendered, null, '\t')}\n`).toMatchFileSnapshot(
			'./__snapshots__/messages.rendered.json'
		);
	});
});
