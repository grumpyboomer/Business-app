/**
 * Map geometry for the Explore map (pure, no map library): bounds, straight-line distance and
 * drive-time estimates. Every point is fictional and approximate (a district centre, never a
 * building); drive times are never from a routing API.
 */

export interface LngLat {
  lng: number
  lat: number
}

/** [west, south, east, north], the order MapLibre's fitBounds takes as [[w, s], [e, n]]. */
export type Bounds = [number, number, number, number]

/** Centre of Al Khobar, for "are you in the Eastern Province?". */
export const KHOBAR: LngLat = { lat: 26.285, lng: 50.2 }
/** Further than this from Al Khobar counts as outside the area the demo covers. */
export const AREA_RADIUS_KM = 60
/** Straight-line estimates assume this average speed. */
export const ESTIMATE_KMH = 40

export function inBounds(p: LngLat, [w, s, e, n]: Bounds): boolean {
  return p.lng >= w && p.lng <= e && p.lat >= s && p.lat <= n
}

/** The smallest box around the points, or null for none. */
export function boundsOf(points: LngLat[]): Bounds | null {
  if (!points.length) return null
  let w = Infinity
  let s = Infinity
  let e = -Infinity
  let n = -Infinity
  for (const p of points) {
    w = Math.min(w, p.lng)
    e = Math.max(e, p.lng)
    s = Math.min(s, p.lat)
    n = Math.max(n, p.lat)
  }
  return [w, s, e, n]
}

const rad = (d: number) => (d * Math.PI) / 180

/** Great-circle distance in km. */
export function haversineKm(a: LngLat, b: LngLat): number {
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export interface DriveTime {
  minutes: number
  /** True when it is a straight-line estimate ("about 15 min"), not the seed's figure. */
  estimate: boolean
}

/**
 * Drive time to a space from the renter's shared location: the straight-line distance at 40 km/h,
 * rounded to 5 minutes (at least 5). Always an estimate; there is no default origin.
 */
export function driveMinutes(space: { geo: LngLat }, origin: LngLat): DriveTime {
  const minutes = Math.max(5, Math.round(((haversineKm(origin, space.geo) / ESTIMATE_KMH) * 60) / 5) * 5)
  return { minutes, estimate: true }
}

export const driveLabel = (d: DriveTime) => `${d.estimate ? 'about ' : ''}${d.minutes} min drive`

/** True when the point is close enough to Al Khobar for the demo's drive times to make sense. */
export const inArea = (p: LngLat) => haversineKm(p, KHOBAR) <= AREA_RADIUS_KM
