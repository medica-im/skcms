/** A name over this length gives way to the entry's label, unless the directory shows both. */
const LONG_NAME = 30;

export interface CardTitle {
	title: string;
	/** Shown smaller under the title, only when the directory asks for it and the label differs from the name. */
	fullName?: string;
}

export function cardTitle(
	entry: { name: string; label?: string | null },
	withFullName: boolean
): CardTitle {
	const label = entry.label?.trim();
	if (withFullName) {
		return label && label !== entry.name
			? { title: label, fullName: entry.name }
			: { title: entry.name };
	}
	return { title: entry.name.length > LONG_NAME && entry.label ? entry.label : entry.name };
}
