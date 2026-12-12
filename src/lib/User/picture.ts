export interface Picture {
	sm: string;
	lg: string;
	/** Where it came from: what the user uploaded here, or their Google account. */
	source: 'uploaded' | 'google';
}

/** The picture to show for a user: the uploaded one, else the Google photo, else none. */
export function pictureOf(
	uploaded: { sm: string; lg: string } | null | undefined,
	google: string | null | undefined
): Picture | null {
	if (uploaded?.sm && uploaded?.lg) return { sm: uploaded.sm, lg: uploaded.lg, source: 'uploaded' };
	if (google) return { sm: google, lg: google, source: 'google' };
	return null;
}
