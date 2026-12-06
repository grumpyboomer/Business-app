import { describe, expect, it } from 'vitest'
import { SPACES } from '../data/spaces'
import { boundsOf, driveLabel, driveMinutes, haversineKm, inArea, inBounds } from './geo'

/** Map view spec (Research/Map view benchmark/04-feature-spec.md): AC14 and AC21. */
describe('geo', () => {
  it('AC14: inBounds keeps exactly the points inside the visible box', () => {
    const khobarOnly: [number, number, number, number] = [50.18, 26.25, 50.23, 26.36]
    // The 11 original spaces only; spaces marked isNew join later and are left out of these counts.
    const inside = SPACES.filter((s) => !s.isNew && inBounds(s.geo, khobarOnly)).map((s) => s.id).sort()
    expect(inside).toEqual(['aqrabiyah-shopfront', 'corniche-rooftop', 'khobar-office-floor', 'khobar-quiet-cafe', 'rakah-warehouse'])
  })

  it('boundsOf wraps every space, and is null for none', () => {
    const b = boundsOf(SPACES.map((s) => s.geo))!
    for (const s of SPACES) expect(inBounds(s.geo, b)).toBe(true)
    expect(boundsOf([])).toBeNull()
  })

  it('haversineKm: Dammam to Al Khobar is about 20 km', () => {
    const d = haversineKm({ lat: 26.434, lng: 50.103 }, { lat: 26.285, lng: 50.2 })
    expect(d).toBeGreaterThan(17)
    expect(d).toBeLessThan(22)
  })

  it('AC21: from a shared location, an "about" estimate at 40 km/h, rounded to 5; no default origin', () => {
    const rakah = SPACES.find((s) => s.id === 'rakah-warehouse')!
    expect(driveMinutes(rakah, rakah.geo)).toEqual({ minutes: 5, estimate: true })
    const far = driveMinutes(rakah, { lat: 26.14, lng: 50.06 })
    expect(far.estimate).toBe(true)
    expect(far.minutes % 5).toBe(0)
    expect(driveLabel(far)).toMatch(/^about \d+ min drive$/)
  })

  it('every space has a point in the Eastern Province, and no two share one (spec §8)', () => {
    for (const s of SPACES) expect(inArea(s.geo)).toBe(true)
    for (const a of SPACES) for (const b of SPACES) if (a.id < b.id) expect(haversineKm(a.geo, b.geo)).toBeGreaterThan(0.25)
  })
})
