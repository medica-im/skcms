import type { MapData } from '#lib/interfaces/mapData.interface.ts';

/** West, south, east, north — the order MapLibre's fitBounds takes. */
export type Bounds = [number, number, number, number];

export type Framing =
	| { kind: 'bounds'; bounds: Bounds }
	| { kind: 'point'; lngLat: [number, number]; zoom: number };

const DEFAULT_ZOOM = 15;

/** The markers' places, as lng/lat, which is what MapLibre reads (MapData holds lat/lng). */
const lngLats = (data: MapData[]): [number, number][] =>
	data.map((d) => [d.latLng[1], d.latLng[0]]);

/**
 * Where the camera goes to show these markers, or null to leave it where it is.
 *
 * Several distinct places are framed by the box that holds them. One place — or
 * many markers on the same one — is framed by itself: a box of no size cannot
 * be fitted, the camera would zoom in as far as it goes. `include` is a point
 * that must stay in the frame without being a marker, the home marker.
 */
export function framingOf(data: MapData[], include?: [number, number]): Framing | null {
	if (!data.length) return null;
	const points = lngLats(data);
	// A lone marker keeps its own zoom whatever the home marker is: the box
	// round the two would be the map's old behaviour for one place only by luck.
	const all = include && data.length > 1 ? [...points, include] : points;
	if (new Set(all.map((p) => p.join())).size > 1) {
		const lngs = all.map((p) => p[0]);
		const lats = all.map((p) => p[1]);
		return {
			kind: 'bounds',
			bounds: [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)]
		};
	}
	return { kind: 'point', lngLat: points[0], zoom: data[0].zoom || DEFAULT_ZOOM };
}

/**
 * Identifies the set of places a map shows, ignoring order and everything but
 * position: the camera moves when a marker appears or goes, not when a popup's
 * text changes.
 */
export function pointsKey(data: MapData[]): string {
	return lngLats(data)
		.map((p) => p.join())
		.sort()
		.join('|');
}
