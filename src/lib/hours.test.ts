import { describe, expect, it } from 'vitest'
import { getSpace } from '../data/spaces'
import { freeStartTimes, isDayClosed } from './checkout'
import { bookableWindowOn, daysLabel, fitsBookableHours, hoursLabel, offPeakHoursOf, weekday } from './hours'

// 2026-12-06 is a Sunday; 2026-12-11 a Friday; 2026-12-12 a Saturday.
const SUN = '2026-12-06'
const FRI = '2026-12-11'
const SAT = '2026-12-12'
const cafe = getSpace('khobar-quiet-cafe')!
const office = getSpace('khobar-office-floor')!

describe('rentable hours (IDEAS feature 1)', () => {
  it('reads the weekday of a date', () => {
    expect(weekday(SUN)).toBe(0)
    expect(weekday(FRI)).toBe(5)
  })

  it('labels windows the Saudi way', () => {
    expect(daysLabel([0, 1, 2, 3, 4])).toBe('Sun–Thu')
    expect(daysLabel([5, 6])).toBe('Fri–Sat')
    expect(daysLabel([0, 1, 2, 3, 4, 5, 6])).toBe('Every day')
    expect(daysLabel([0, 2, 3])).toBe('Sun, Tue–Wed')
    expect(hoursLabel(cafe.bookableHours!)).toBe('Sun–Thu 08:00–16:00 · Sat 08:00–12:00')
  })

  it('finds the window of a day, and none on a closed day', () => {
    expect(bookableWindowOn(cafe, SUN)).toMatchObject({ from: '08:00', to: '16:00' })
    expect(bookableWindowOn(cafe, FRI)).toBeNull()
    expect(isDayClosed(cafe.id, FRI)).toBe(true)
    expect(isDayClosed(cafe.id, SAT)).toBe(false)
  })

  it('offers only start times inside the window, ending by its close', () => {
    const times = freeStartTimes(cafe.id, SUN, 3)
    expect(times.length).toBeGreaterThan(0)
    for (const t of times) expect(fitsBookableHours(cafe, SUN, t, 3)).toBe(true)
    expect(times.every((t) => t >= '08:00' && t <= '13:00')).toBe(true)
    expect(freeStartTimes(cafe.id, FRI, 2)).toEqual([])
    expect(fitsBookableHours(cafe, SUN, '15:00', 2)).toBe(false)
  })
})

describe('off-peak hours', () => {
  it('counts the hours of a booking inside the off-peak window', () => {
    // Office floor: off-peak Sun–Wed 08:00–13:00.
    expect(offPeakHoursOf(office, SUN, '11:00', 5)).toBe(2)
    expect(offPeakHoursOf(office, SUN, '08:00', 5)).toBe(5)
    expect(offPeakHoursOf(office, SUN, '14:00', 5)).toBe(0)
    expect(offPeakHoursOf(office, SAT, '08:00', 5)).toBe(0)
    expect(offPeakHoursOf(office, SUN, '12:30', 5)).toBe(0.5)
    expect(offPeakHoursOf(office, null, '08:00', 5)).toBe(0)
  })
})
