import type { Space } from '../data/types'
import { isLicensed } from './licences'
import type { LngLat } from './geo'

/**
 * The live map card on Explore (map-entry Option A, 6 Dec): a pre-rendered OpenFreeMap snapshot
 * (public/map/preview-{light,dark}.webp, 356×132 base) with DOM pins placed on it by Web Mercator
 * maths. No map library on Explore. The frame is the Khobar–Dhahran cluster of the spaces
 * themselves, padded; there is no landmark or "you are here" point. Pure, so it is tested.
 */
export const PREVIEW = {
  west: 49.904594,
  east: 50.311406,
  south: 26.251702,
  north: 26.386906,
  width: 356,
  height: 132,
} as const

const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))

/** Where a point sits in the snapshot, as fractions 0–1 (x from the west edge, y from the north edge). */
export function project(p: LngLat): { x: number; y: number } {
  const x = (p.lng - PREVIEW.west) / (PREVIEW.east - PREVIEW.west)
  const y = (mercY(PREVIEW.north) - mercY(p.lat)) / (mercY(PREVIEW.north) - mercY(PREVIEW.south))
  return { x, y }
}

export const inPreview = (s: { geo: LngLat }) => {
  const { x, y } = project(s.geo)
  return x >= 0 && x <= 1 && y >= 0 && y <= 1
}

export type Edge = 'up' | 'down' | 'left' | 'right'

/** Spaces outside the frame, per side, with the mean position along that side (0–1) for the hint. */
export function edgeCounts(spaces: readonly { geo: LngLat }[]): Record<Edge, { n: number; at: number }> {
  const acc: Record<Edge, number[]> = { up: [], down: [], left: [], right: [] }
  for (const s of spaces) {
    const { x, y } = project(s.geo)
    if (y < 0) acc.up.push(x)
    else if (y > 1) acc.down.push(x)
    else if (x < 0) acc.left.push(y)
    else if (x > 1) acc.right.push(y)
  }
  const out = {} as Record<Edge, { n: number; at: number }>
  for (const e of Object.keys(acc) as Edge[]) {
    const v = acc[e]
    out[e] = { n: v.length, at: v.length ? Math.min(1, Math.max(0, v.reduce((a, b) => a + b, 0) / v.length)) : 0.5 }
  }
  return out
}

/** Pill height in the card (smaller than the full map's 32 px pins). */
export const PILL_H = 26
const GAP = 1
/** Pills stay this far inside the frame. */
const EDGE = 1

/** Rough pill width: bold 13 px digits ≈ 7.6 px each, plus padding, plus the mint dot when free today. */
export function pillWidth(s: Pick<Space, 'pricePerHour' | 'freeToday'>, priceText: string): number {
  return 20 + priceText.length * 7.6 + (s.freeToday ? 12 : 0)
}

export interface PreviewPoint {
  space: Space
  x: number
  y: number
}

/**
 * Which spaces get a price pill (the rest are dots), with no two pills overlapping at this width.
 * Only licensed spaces get a pill. To show as many prices as possible, the spaces with the fewest
 * clashes go first; ties go to free today, then the cheapest. At most `max` pills.
 */
export function pickPills(points: readonly PreviewPoint[], widthPx: number, priceText: (s: Space) => string, max = 4): Set<string> {
  const box = (p: PreviewPoint) => {
    const w = pillWidth(p.space, priceText(p.space))
    // Pills are kept inside the frame, so clamp the centre the same way the card does.
    const { left: cx, top: cy } = clampPill(p.x, p.y, w, widthPx)
    return { l: cx - w / 2, r: cx + w / 2, t: cy - PILL_H / 2, b: cy + PILL_H / 2 }
  }
  const cands = points.filter((p) => isLicensed(p.space)).map((p) => ({ id: p.space.id, s: p.space, b: box(p) }))
  const clash = (a: (typeof cands)[number]['b'], b: (typeof cands)[number]['b']) =>
    a.l < b.r + GAP && b.l < a.r + GAP && a.t < b.b + GAP && b.t < a.b + GAP
  const degree = new Map(cands.map((c) => [c.id, cands.filter((o) => o !== c && clash(c.b, o.b)).length]))
  const order = [...cands].sort(
    (a, b) => degree.get(a.id)! - degree.get(b.id)! || Number(Boolean(b.s.freeToday)) - Number(Boolean(a.s.freeToday)) || a.s.pricePerHour - b.s.pricePerHour,
  )
  const chosen: typeof cands = []
  for (const c of order) {
    if (chosen.length >= max) break
    if (chosen.every((o) => !clash(c.b, o.b))) chosen.push(c)
  }
  return new Set(chosen.map((c) => c.id))
}

/** Clamp a pill's centre inside the frame (fractions), matching pickPills. */
export function clampPill(x: number, y: number, pillW: number, widthPx: number): { left: number; top: number } {
  const heightPx = (widthPx * PREVIEW.height) / PREVIEW.width
  return {
    left: Math.min(widthPx - pillW / 2 - EDGE, Math.max(pillW / 2 + EDGE, x * widthPx)),
    top: Math.min(heightPx - PILL_H / 2 - EDGE, Math.max(PILL_H / 2 + EDGE, y * heightPx)),
  }
}

/** Licensed, free today. The "● 7 free today" chip counts these among the spaces that pass the filters. */
export const freeTodayCount = (spaces: readonly Space[]) => spaces.filter((s) => s.freeToday && isLicensed(s)).length
