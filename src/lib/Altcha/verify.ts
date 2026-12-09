import { APP_URL } from '#lib/utils/appUrl.ts';

/** Whether the backend accepts the widget's payload. Anything but a clear yes is a no. */
export const verifyAltcha = async (
	fetch: typeof globalThis.fetch,
	payload: FormDataEntryValue | null
): Promise<boolean> => {
	if (typeof payload !== 'string' || !payload) return false;
	try {
		const response = await fetch(`${APP_URL}/api/v2/altcha/verify`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ payload })
		});
		if (!response.ok) {
			console.error(`ALTCHA verification answered HTTP ${response.status}`);
			return false;
		}
		return (await response.json()).verified === true;
	} catch (error) {
		console.error('ALTCHA verification failed', error);
		return false;
	}
};
