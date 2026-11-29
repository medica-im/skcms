/** OpenStreetMap at an address: centred on it, with a marker (mlat/mlon) on the place. */
export const osmUrl = (place: {
	latitude: string | number;
	longitude: string | number;
	zoom?: number | null;
}) => {
	const { latitude, longitude } = place;
	return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=${place.zoom || 19}/${latitude}/${longitude}`;
};
