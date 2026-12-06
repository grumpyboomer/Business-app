import { describe, expect, it } from 'vitest'
import { getSpace } from '../data/spaces'
import { PERMIT_DISCLAIMER, addWorkingDays, earliestPublicEventDate, likelyPermitSteps, tooSoonForPermit } from './permits'

/** Guardrails from the legal check: GEA lead time for public events, licence wording, no final advice. */
describe('GEA lead time', () => {
  it('counts Sunday to Thursday as working days, skipping Friday and Saturday', () => {
    expect(addWorkingDays('2026-12-03', 1)).toBe('2026-12-06') // Thu → Sun
    expect(addWorkingDays('2026-12-06', 5)).toBe('2026-12-13') // Sun + 5 working days → next Sun
    expect(addWorkingDays('2026-11-30', 30)).toBe('2027-01-11') // Mon + 6 working weeks (Tue 1 Dec is day 1)
  })

  it('blocks public event dates that leave less than about 30 working days', () => {
    expect(earliestPublicEventDate('2026-11-30')).toBe('2027-01-11')
    expect(tooSoonForPermit('2026-12-10', '2026-11-30')).toBe(true)
    expect(tooSoonForPermit('2027-01-10', '2026-11-30')).toBe(true)
    expect(tooSoonForPermit('2027-01-11', '2026-11-30')).toBe(false)
  })
})

describe('likelyPermitSteps', () => {
  it('names the venue licences as verified only for licensed spaces', () => {
    expect(likelyPermitSteps(getSpace('rakah-warehouse')!, 80).join(' ')).toContain('verified for this space')
    expect(likelyPermitSteps(getSpace('dhahran-rooftop-studio')!, 40).join(' ')).toContain('still checking')
  })

  it('never promises a permit', () => {
    const text = [...likelyPermitSteps(getSpace('corniche-rooftop')!, 150), PERMIT_DISCLAIMER].join(' ').toLowerCase()
    expect(text).not.toMatch(/guarantee|handled for you/)
    expect(PERMIT_DISCLAIMER).toMatch(/not final advice/)
  })
})
