import { describe, expect, it } from 'vitest'
import { getSpace, SPACES } from '../data/spaces'
import { NO_FILTERS, passesFilters } from './exploreFilters'
import { isLicensed } from './licences'
import { clampPill, edgeCounts, freeTodayCount, inPreview, pickPills, pillWidth, PILL_H, PREVIEW, project } from './mapPreview'
import { formatSAR } from './pricing'

/** Map entry Option A (Research/Explore home (6 Dec)/map-entry/README.md, acceptance checks 5–6). */
const price = (s: { pricePerHour: number }) => formatSAR(s.pricePerHour)
const pointsOf = (spaces = SPACES) => spaces.filter(inPreview).map((space) => ({ space, ...project(space.geo) }))

describe('map preview card', () => {
  it('projects the four corners to 0 and 1', () => {
    expect(project({ lng: PREVIEW.west, lat: PREVIEW.north })).toEqual({ x: 0, y: 0 })
    const se = project({ lng: PREVIEW.east, lat: PREVIEW.south })
    expect(se.x).toBeCloseTo(1, 6)
    expect(se.y).toBeCloseTo(1, 6)
  })

  it('puts The Rakah Warehouse where the snapshot shows it (0.714, 0.288 ± 0.01)', () => {
    const p = project(getSpace('rakah-warehouse')!.geo)
    expect(Math.abs(p.x - 0.714)).toBeLessThan(0.01)
    expect(Math.abs(p.y - 0.288)).toBeLessThan(0.01)
  })

  it('counts 2 spaces above the frame and 1 below with no filters', () => {
    const e = edgeCounts(SPACES)
    expect(e.up.n).toBe(2)
    expect(e.down.n).toBe(1)
    expect(e.left.n + e.right.n).toBe(0)
  })

  it('shows 4 price pills at 390 and 375 wide, never overlapping, only for licensed spaces', () => {
    for (const width of [358, 343]) {
      const pts = pointsOf()
      const ids = pickPills(pts, width, price)
      expect(ids.size).toBe(4)
      const boxes = pts
        .filter((p) => ids.has(p.space.id))
        .map((p) => {
          expect(isLicensed(p.space)).toBe(true)
          const w = pillWidth(p.space, price(p.space))
          const { left: cx, top: cy } = clampPill(p.x, p.y, w, width)
          return { l: cx - w / 2, r: cx + w / 2, t: cy - PILL_H / 2, b: cy + PILL_H / 2 }
        })
      for (const a of boxes) for (const b of boxes) if (a !== b) expect(a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b).toBe(false)
    }
  })

  it('caps the pills at the given maximum', () => {
    expect(pickPills(pointsOf(), 358, price, 2).size).toBeLessThanOrEqual(2)
  })

  it('follows the filters: fewer spaces, fewer pins, and the free-today count drops', () => {
    // The 11 original spaces only; spaces marked isNew join later and are left out of these counts.
    const all = SPACES.filter((s) => !s.isNew && passesFilters(s, NO_FILTERS))
    expect(freeTodayCount(all)).toBe(7)
    const big = SPACES.filter((s) => !s.isNew && passesFilters(s, { ...NO_FILTERS, guests: 200 }))
    expect(big.length).toBeLessThan(all.length)
    expect(pointsOf(big).length).toBeLessThan(pointsOf(all).length)
    expect(freeTodayCount(big)).toBeLessThan(7)
  })
})
