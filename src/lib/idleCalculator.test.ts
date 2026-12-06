import { describe, expect, it } from 'vitest'
import { COMMISSION_RATE } from '../config/business'
import { SPACES } from '../data/spaces'
import { idleEarnings, typicalHourly, WEEKS_PER_MONTH } from './idleCalculator'

describe('idleEarnings', () => {
  it('books a share of the idle hours and takes the commission off', () => {
    // 20 h a week × 52/12 weeks × 25% = 21.67 → 22 booked hours
    const e = idleEarnings({ idleHoursPerWeek: 20, pricePerHour: 200, bookedShare: 0.25 }, 0.1)
    expect(e.bookedHours).toBe(22)
    expect(e.gross).toBe(4400)
    expect(e.commission).toBe(440)
    expect(e.net).toBe(3960)
    expect(e.bookings).toBe(4)
  })

  it('uses the commission from business.ts by default', () => {
    const e = idleEarnings({ idleHoursPerWeek: 30, pricePerHour: 300, bookedShare: 1 })
    expect(e.bookedHours).toBe(Math.round(30 * WEEKS_PER_MONTH))
    expect(e.commission).toBeCloseTo(e.gross * COMMISSION_RATE, 2)
    expect(e.net + e.commission).toBeCloseTo(e.gross, 2)
  })

  it('treats empty or negative input as nothing booked', () => {
    expect(idleEarnings({ idleHoursPerWeek: -5, pricePerHour: 200, bookedShare: 0.5 }).net).toBe(0)
    expect(idleEarnings({ idleHoursPerWeek: 20, pricePerHour: Number.NaN, bookedShare: 0.5 }).gross).toBe(0)
    expect(idleEarnings({ idleHoursPerWeek: 20, pricePerHour: 200, bookedShare: 3 }).bookedHours).toBe(Math.round(20 * WEEKS_PER_MONTH))
  })
})

describe('typicalHourly', () => {
  it('is the median price of listed spaces of that kind, to SAR 10', () => {
    const studios = SPACES.filter((s) => s.type === 'studio').map((s) => s.pricePerHour).sort((a, b) => a - b)
    expect(studios.length).toBeGreaterThan(0)
    expect(typicalHourly('studio') % 10).toBe(0)
    expect(typicalHourly('studio')).toBeGreaterThanOrEqual(studios[0])
    expect(typicalHourly('studio')).toBeLessThanOrEqual(studios[studios.length - 1])
  })

  it('falls back to every space when none of that kind is listed', () => {
    expect(typicalHourly('cafe', SPACES.filter((s) => s.type !== 'cafe'))).toBeGreaterThan(0)
  })
})
