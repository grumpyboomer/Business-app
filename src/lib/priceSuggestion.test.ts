import { describe, expect, it } from 'vitest'
import { DAY_RATE_HOURS, MIN_SUGGESTED_HOURLY, SEASON_FACTOR } from '../config/business'
import { SPACES } from '../data/spaces'
import type { Space } from '../data/types'
import {
  bookedHoursAt,
  clampToCurve,
  DEMAND_BASE_HOURS,
  demandBand,
  demandCurve,
  findComparables,
  median,
  monthlyPayoutAt,
  perSqmHour,
  roundTo,
  suggestPrice,
} from './priceSuggestion'

/** A minimal sample space for hand-checkable numbers. */
const space = (id: string, patch: Partial<Space>): Space => ({ ...SPACES[0], id, featured: false, ...patch })
const SAMPLE: Space[] = [
  space('w-khobar', { type: 'warehouse', city: 'Al Khobar', sizeSqm: 400, pricePerHour: 400 }), // 1.00 / m² / h
  space('w-dammam', { type: 'warehouse', city: 'Dammam', sizeSqm: 1000, pricePerHour: 600 }), //   0.60
  space('w-dhahran', { type: 'warehouse', city: 'Dhahran', sizeSqm: 500, pricePerHour: 400 }), //  0.80
  space('r-khobar', { type: 'rooftop', city: 'Al Khobar', sizeSqm: 200, pricePerHour: 300 }), //   1.50
  space('s-khobar', { type: 'shop', city: 'Al Khobar', sizeSqm: 100, pricePerHour: 200 }), //      2.00
]

describe('helpers', () => {
  it('works out the median and friendly rounding', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 3, 2])).toBe(2.5)
    expect(roundTo(377.42, 10)).toBe(380)
    expect(roundTo(2660, 100)).toBe(2700)
    expect(perSqmHour({ pricePerHour: 450, sizeSqm: 300 })).toBe(1.5)
  })
})

describe('findComparables', () => {
  it('widens from type and city, to type, to city, to everything', () => {
    expect(findComparables({ type: 'warehouse', city: 'Al Khobar', sizeSqm: 300 }, SAMPLE).basis).toBe('type')
    expect(findComparables({ type: 'farm', city: 'Al Khobar', sizeSqm: 300 }, SAMPLE)).toMatchObject({ basis: 'city' })
    expect(findComparables({ type: 'farm', city: 'Al Khobar', sizeSqm: 300 }, SAMPLE).comparables.map((s) => s.id)).toEqual(['w-khobar', 'r-khobar', 's-khobar'])
    expect(findComparables({ type: 'farm', city: 'Dammam', sizeSqm: 300 }, SAMPLE).basis).toBe('all')
    const twoInKhobar = [...SAMPLE, space('w-khobar-2', { type: 'warehouse', city: 'Al Khobar', sizeSqm: 300, pricePerHour: 300 })]
    expect(findComparables({ type: 'warehouse', city: 'Al Khobar', sizeSqm: 300 }, twoInKhobar).basis).toBe('type-and-city')
  })
})

describe('suggestPrice', () => {
  const warehouse = { type: 'warehouse', city: 'Al Khobar', sizeSqm: 500 } as const

  it('uses the median rate of similar spaces, times the size and the busy-season factor', () => {
    // median of 1.00, 0.60, 0.80 = 0.80 / m² / h → 400 / h for 500 m² → × 1.1 in November = 440
    const s = suggestPrice(warehouse, 11, SAMPLE)
    expect(s.basePerSqmHour).toBeCloseTo(0.8)
    expect(s.season).toBe('busy')
    expect(s.hourly).toBe(roundTo(400 * SEASON_FACTOR.busy, 10))
    expect(s.hourly).toBe(440)
    expect(s.daily).toBe(roundTo(440 * DAY_RATE_HOURS, 100)) // 3,100
    expect(s.peakHourly).toBe(510) // 440 × 1.15 = 506 → 510
  })

  it('suggests less in the quiet summer months', () => {
    const summer = suggestPrice(warehouse, 7, SAMPLE)
    expect(summer.season).toBe('quiet')
    expect(summer.hourly).toBe(340) // 400 × 0.85
    expect(summer.hourly).toBeLessThan(suggestPrice(warehouse, 1, SAMPLE).hourly)
  })

  it('never suggests less than the floor, and says so', () => {
    const tiny = suggestPrice({ type: 'warehouse', city: 'Dammam', sizeSqm: 20 }, 11, SAMPLE)
    expect(tiny.hourly).toBe(MIN_SUGGESTED_HOURLY)
    expect(tiny.reasons.at(-1)).toMatch(/^Floor:/)
  })

  it('explains the price: similar spaces, season, demand and the day rate', () => {
    const r = suggestPrice(warehouse, 11, SAMPLE).reasons
    expect(r).toHaveLength(4)
    expect(r[0]).toMatch(/^Similar spaces: 3 warehouse spaces in the Eastern Province/)
    expect(r[1]).toMatch(/^Season: November is in the busy season/)
    expect(r[2]).toContain('SAR 510')
    expect(r[3]).toContain('SAR 3,100')
  })

  it('gives day rates that pass the booking rules for the real sample data', () => {
    for (const s of SPACES) {
      const p = suggestPrice({ type: s.type, city: s.city, sizeSqm: s.sizeSqm }, 11)
      expect(p.hourly).toBeGreaterThanOrEqual(MIN_SUGGESTED_HOURLY)
      expect(p.daily).toBeGreaterThan(p.hourly * 2)
      expect(p.daily).toBeLessThan(p.hourly * 12)
    }
  })

  it('rejects a size of zero', () => {
    expect(() => suggestPrice({ ...warehouse, sizeSqm: 0 }, 11, SAMPLE)).toThrow()
  })
})

describe('example demand curve', () => {
  const RATE = 0.1

  it('books fewer hours as the price rises', () => {
    const c = demandCurve(400, 'busy', RATE)
    expect(c.min).toBe(200)
    expect(c.max).toBe(720)
    for (let k = 1; k < c.points.length; k++) expect(c.points[k].hours).toBeLessThan(c.points[k - 1].hours)
  })

  it('puts the highest example payout at the suggested price', () => {
    for (const suggested of [150, 400, 980]) {
      const c = demandCurve(suggested, 'busy', RATE)
      const best = c.points.reduce((a, b) => (b.payout > a.payout ? b : a))
      expect(Math.abs(best.price - suggested)).toBeLessThanOrEqual(c.step)
    }
  })

  it('books three quarters of the base hours at the suggestion, fewer in the quiet season', () => {
    expect(bookedHoursAt(400, 400, 'busy')).toBeCloseTo(DEMAND_BASE_HOURS.busy * 0.75, 5)
    expect(bookedHoursAt(400, 400, 'quiet')).toBeLessThan(bookedHoursAt(400, 400, 'busy'))
    expect(monthlyPayoutAt(400, 400, 'busy', RATE)).toBe(Math.round(400 * DEMAND_BASE_HOURS.busy * 0.75 * 0.9))
  })

  it('keeps the rooftop example near the Financial Brief (SAR 1,100 to 3,500 a month)', () => {
    const payout = monthlyPayoutAt(380, 380, 'busy', RATE)
    expect(payout).toBeGreaterThanOrEqual(1100)
    expect(payout).toBeLessThanOrEqual(3500)
    expect(Math.round(bookedHoursAt(380, 380, 'busy'))).toBe(10)
  })

  it('clamps and snaps prices to the curve, and names the demand band', () => {
    expect(clampToCurve(377, 400)).toBe(380)
    expect(clampToCurve(5, 400)).toBe(200)
    expect(clampToCurve(9999, 400)).toBe(720)
    expect(demandBand(300, 400)).toBe('high')
    expect(demandBand(420, 400)).toBe('steady')
    expect(demandBand(500, 400)).toBe('low')
  })
})
