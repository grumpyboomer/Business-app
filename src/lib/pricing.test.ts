import { describe, expect, it } from 'vitest'
import {
  ADDON_HOURS_PER_DAY,
  ADDON_MARGIN,
  COMMISSION_RATE,
  DEPOSIT_HOLD,
  RENTER_SERVICE_FEE_RATE,
  VAT_RATE,
  VAT_REGISTERED,
} from '../config/business'
import { getSpace } from '../data/spaces'
import { dayRateIsCheaper, formatSAR, priceBooking, validateBooking } from './pricing'

const warehouse = getSpace('rakah-warehouse')!

describe('priceBooking', () => {
  it('uses the locked Financial Brief rates', () => {
    expect(COMMISSION_RATE).toBe(0.1)
    expect(RENTER_SERVICE_FEE_RATE).toBe(0.05)
    expect(ADDON_MARGIN).toBe(0.2)
    expect(VAT_RATE).toBe(0.15)
    expect(DEPOSIT_HOLD).toEqual({ personal: 500, professional: 2000 })
  })

  it('prices an hourly booking with a 5% service fee and no VAT (not VAT-registered yet)', () => {
    const p = priceBooking({ space: warehouse, unit: 'hour', quantity: 6, addOnIds: [] })
    expect(p.spaceLine.amount).toBe(450 * 6)
    expect(p.spaceLine.label).toBe('The Rakah Warehouse · 6 hours')
    expect(p.subtotal).toBe(2700)
    expect(p.serviceFee).toBeCloseTo(2700 * RENTER_SERVICE_FEE_RATE)
    expect(VAT_REGISTERED).toBe(false)
    expect(p.vat).toBe(0)
    expect(p.total).toBe(2700 + p.serviceFee)
    expect(p.depositHold).toBe(DEPOSIT_HOLD.personal)
  })

  it('takes 10% commission from the owner payout, and 5% service fee on the space only', () => {
    const p = priceBooking({ space: warehouse, unit: 'day', quantity: 1, addOnIds: ['furniture'] })
    expect(p.spaceLine.label).toBe('The Rakah Warehouse · 1 day')
    expect(p.commission).toBeCloseTo(3200 * COMMISSION_RATE)
    expect(p.ownerPayout).toBeCloseTo(3200 * (1 - COMMISSION_RATE))
    expect(p.serviceFee).toBeCloseTo(3200 * RENTER_SERVICE_FEE_RATE)
  })

  it('adds 20% margin to add-ons and scales hourly add-ons by hours', () => {
    const p = priceBooking({ space: warehouse, unit: 'hour', quantity: 5, addOnIds: ['security', 'cleaning'] })
    const security = p.addOnLines.find((l) => l.id === 'security')!
    const cleaning = p.addOnLines.find((l) => l.id === 'cleaning')!
    expect(security.label).toBe('Security · 5 h')
    expect(security.amount).toBeCloseTo(64 * (1 + ADDON_MARGIN) * 5)
    expect(cleaning.label).toBe('Cleaning')
    expect(cleaning.amount).toBeCloseTo(240 * (1 + ADDON_MARGIN))
    expect(p.platformRevenue).toBeCloseTo(p.commission + p.serviceFee + (64 * 5 + 240) * ADDON_MARGIN)
  })

  it('charges hourly add-ons for a fixed number of hours per day', () => {
    const p = priceBooking({ space: warehouse, unit: 'day', quantity: 2, addOnIds: ['security'] })
    const hours = 2 * ADDON_HOURS_PER_DAY
    expect(p.addOnLines[0].label).toBe(`Security · ${hours} h`)
    expect(p.addOnLines[0].amount).toBeCloseTo(64 * (1 + ADDON_MARGIN) * hours)
  })

  it('sets refundable deposit hold by track and excludes it from total', () => {
    const personal = priceBooking({ space: warehouse, unit: 'hour', quantity: 6, addOnIds: [], track: 'personal' })
    const pro = priceBooking({ space: warehouse, unit: 'hour', quantity: 6, addOnIds: [], track: 'professional' })
    expect(personal.depositHold).toBe(500)
    expect(pro.depositHold).toBe(2000)
    expect(pro.total).toBe(personal.total)
  })

  it('adds up exactly: subtotal = lines, total = subtotal + serviceFee (+ VAT once registered)', () => {
    const p = priceBooking({ space: warehouse, unit: 'hour', quantity: 5, addOnIds: ['furniture', 'lighting', 'av', 'cleaning', 'security'] })
    const lines = p.spaceLine.amount + p.addOnLines.reduce((s, l) => s + l.amount, 0)
    expect(p.subtotal).toBeCloseTo(lines, 2)
    expect(p.total).toBeCloseTo(p.subtotal + p.serviceFee + p.vat, 2)
  })

  it('rounds the fee and commission to the halala (Financial Brief p. 1: SAR 1,650)', () => {
    const p = priceBooking({ space: { ...warehouse, pricePerHour: 330 }, unit: 'hour', quantity: 5, addOnIds: [] })
    expect(p.subtotal).toBe(1650)
    expect(p.serviceFee).toBe(82.5)
    expect(p.vat).toBe(0)
    expect(p.total).toBe(1732.5)
    expect(p.commission).toBe(165)
    expect(p.ownerPayout).toBe(1485)
    expect(p.platformRevenue).toBe(247.5)
    expect(formatSAR(p.total)).toBe('SAR 1,732.50')
    expect(formatSAR(p.serviceFee)).toBe('SAR 82.50')
  })

  it('throws if called with an invalid booking', () => {
    expect(() => priceBooking({ space: warehouse, unit: 'hour', quantity: 1, addOnIds: [] })).toThrow(/minimum/)
  })
})

describe('validateBooking', () => {
  it('accepts a valid booking', () => {
    expect(validateBooking(warehouse, 'hour', 5)).toBeNull()
    expect(validateBooking(warehouse, 'day', 1)).toBeNull()
  })

  it('reports the minimum hours instead of throwing', () => {
    expect(validateBooking(warehouse, 'hour', 4)).toMatchObject({ kind: 'below-minimum', minHours: 5 })
  })

  it('rejects zero, negative and fractional quantities', () => {
    for (const q of [0, -1, 2.5]) expect(validateBooking(warehouse, 'day', q)?.kind).toBe('invalid-quantity')
  })
})

describe('dayRateIsCheaper', () => {
  it('flags when the day rate beats the hourly total', () => {
    expect(dayRateIsCheaper(warehouse, 8)).toBe(true) // 3,600 > 3,200
    expect(dayRateIsCheaper(warehouse, 4)).toBe(false)
  })
})

describe('formatSAR', () => {
  it('uses thousands separators and drops zero halalas', () => {
    expect(formatSAR(3200)).toBe('SAR 3,200')
    expect(formatSAR(1234.5)).toBe('SAR 1,234.50')
    expect(formatSAR(0.1 + 0.2)).toBe('SAR 0.30')
  })
})

describe('choice lines name the picks (BK-G, P1-4)', () => {
  const base = { space: warehouse, unit: 'hour' as const, quantity: 6 }

  it('AC-G1: "Team experience · Coffee roasting class"', () => {
    const p = priceBooking({ ...base, choices: { 'team-experience': ['coffee-roasting'] } })
    const labels = p.addOnLines.map((l) => ({ label: l.label, detail: l.detail, amount: l.amount }))
    expect(labels).toMatchInlineSnapshot(`
      [
        {
          "amount": 1800,
          "detail": undefined,
          "label": "Team experience · Coffee roasting class",
        },
      ]
    `)
  })

  it('names extra picks on their own line', () => {
    const p = priceBooking({ ...base, choices: { 'team-experience': ['coffee-roasting', 'calligraphy'] } })
    expect(p.addOnLines.map((l) => [l.label, l.detail])).toEqual([
      ['Team experience · Coffee roasting class', undefined],
      ['Extra · Calligraphy workshop', 'Team experience · 1 extra pick'],
    ])
  })

  it('keeps the per-person quantity as a second line', () => {
    const p = priceBooking({ ...base, guests: 40, choices: { 'hospitality-style': ['saudi-coffee'] } })
    expect(p.addOnLines[0].label).toBe('Hospitality style · Saudi coffee and dates')
    expect(p.addOnLines[0].detail).toBe('40 people')
    expect(p.addOnLines[0].amount).toBeCloseTo(15 * 40 * (1 + ADDON_MARGIN), 2)
  })

  it('free picks (a film) add no line', () => {
    const p = priceBooking({ ...base, choices: { film: ['sandline'] } })
    expect(p.addOnLines).toEqual([])
  })

  it.each([
    ['no extras', {}, []],
    ['team day, one pick', { 'team-experience': ['coffee-roasting'] }, ['cleaning']],
    ['team day, two picks', { 'team-experience': ['coffee-roasting', 'quiz-show'] }, ['security', 'av']],
    ['hospitality per person', { 'hospitality-style': ['coffee-cart'] }, ['furniture', 'lighting']],
    ['everything', { 'team-experience': ['escape-box', 'calligraphy'], 'hospitality-style': ['tea-sweets'] }, ['furniture', 'lighting', 'av', 'cleaning', 'security']],
  ])('AC-G2 lines add up to the total: %s', (_name, choices, addOnIds) => {
    const p = priceBooking({ ...base, guests: 35, choices, addOnIds })
    const lines = p.spaceLine.amount + p.addOnLines.reduce((s, l) => s + l.amount, 0) + p.serviceFee + p.vat
    expect(lines).toBeCloseTo(p.total, 2)
    for (const l of p.addOnLines) expect(l.label).not.toMatch(/\d+ picks?$/)
  })
})

describe('off-peak price (IDEAS feature 2)', () => {
  const office = getSpace('khobar-office-floor')!
  const off = office.offPeak!.pricePerHour

  it('charges off-peak hours at the lower rate and the rest at the normal rate', () => {
    const p = priceBooking({ space: office, unit: 'hour', quantity: 5, offPeakHours: 2 })
    expect(p.spaceLine.amount).toBe(office.pricePerHour * 3 + off * 2)
    expect(p.spaceLine.label).toContain('2 off-peak')
    // The fee and commission follow the lower space amount.
    expect(p.serviceFee).toBe(Math.round(p.spaceLine.amount * RENTER_SERVICE_FEE_RATE))
  })

  it('never charges more off-peak hours than booked, and ignores them for a day or a space without off-peak', () => {
    expect(priceBooking({ space: office, unit: 'hour', quantity: 5, offPeakHours: 9 }).spaceLine.amount).toBe(off * 5)
    expect(priceBooking({ space: office, unit: 'day', quantity: 1, offPeakHours: 4 }).spaceLine.amount).toBe(office.pricePerDay)
    const rooftop = getSpace('corniche-rooftop')!
    expect(rooftop.offPeak).toBeUndefined()
    expect(priceBooking({ space: rooftop, unit: 'hour', quantity: 5, offPeakHours: 3 }).spaceLine.amount).toBe(rooftop.pricePerHour * 5)
  })
})

describe('minimum hours (IDEAS feature 3)', () => {
  it('lets a small room book 2 hours but keeps 5 hours for an event space', () => {
    const cafe = getSpace('khobar-quiet-cafe')!
    expect(cafe.minHours).toBe(2)
    expect(validateBooking(cafe, 'hour', 2)).toBeNull()
    expect(validateBooking(cafe, 'hour', 1)?.kind).toBe('below-minimum')
    expect(warehouse.minHours).toBe(5)
    expect(validateBooking(warehouse, 'hour', 2)?.kind).toBe('below-minimum')
  })
})
