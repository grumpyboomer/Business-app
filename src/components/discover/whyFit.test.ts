import { describe, expect, it } from 'vitest'
import { EMPTY_BRIEF } from '../../lib/journey'
import { fitCount, matchSpaces } from '../../lib/match'
import { mustHaveLine, whyFit } from './whyFit'

const brief = { ...EMPTY_BRIEF, freeText: 'Workshop for 40 people in Khobar, budget 3000, need prayer room' }

describe('whyFit', () => {
  it('counts only the asked criteria, so the sheet equals the card', () => {
    const matches = matchSpaces(brief)
    expect(matches.length).toBeGreaterThan(0)
    for (const m of matches) {
      const w = whyFit(m, ['prayerSpace'])
      const fit = fitCount(m)
      expect(w.rows.length).toBe(fit.asked)
      expect(w.rows.filter((r) => r.met).length).toBe(fit.met)
      expect(w.summary.startsWith(`Fits ${fit.met} of ${fit.asked}`)).toBe(true)
      expect(w.mustHaves).toHaveLength(1)
    }
  })

  it('keeps extras and must-haves out of the rows', () => {
    const m = matchSpaces(brief)[0]
    const w = whyFit({ ...m, extras: ['Indoor and air-conditioned'] }, ['prayerSpace', 'parking'])
    expect(w.rows.some((r) => r.label.includes('air-conditioned'))).toBe(false)
    expect(w.also).toEqual(['Indoor and air-conditioned'])
    expect(mustHaveLine(w.mustHaves)).toMatch(/^Your must-haves: Prayer space [✓✕] · Parking for 10\+ cars [✓✕]$/)
    expect(w.groups).toEqual([{ title: 'Your must-haves', rows: w.mustHaves }])
  })

  it('shows what the space offers when the brief has no details', () => {
    const m = matchSpaces({ ...EMPTY_BRIEF, freeText: '' })[0]
    if (!m) return
    const w = whyFit(m, [])
    expect(w.rows.every((r) => r.detail === 'Not in your brief yet')).toBe(true)
    expect(mustHaveLine(w.mustHaves)).toBe('')
    expect(w.groups).toEqual([])
  })
})
