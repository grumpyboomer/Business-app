import { describe, expect, it } from 'vitest'
import { SPACES, getSpace } from '../data/spaces'
import { EMPTY_BRIEF, type EventBrief } from './journey'
import { DEMO_BRIEF, DEMO_BRIEFS, DEMO_SPACE_IDS, EXAMPLE_SENTENCES, SAMPLE_VOICE_SENTENCES } from '../data/demo'
import { briefChips, briefStatus, briefSummary, foundCount, whySentence } from './briefChips'
import {
  MAX_MATCHES,
  MAX_SCORE_GAP,
  effectiveBrief,
  fitCount,
  matchSpaces,
  matchStats,
  meetsNeeds,
  nextWeekday,
  normalizeDigits,
  parseBrief,
  parseBriefExtras,
} from './match'
import { priceBooking } from './pricing'

const brief = (patch: Partial<EventBrief>): EventBrief => ({ ...EMPTY_BRIEF, ...patch })

describe('parseBrief', () => {
  it('reads the demo brief', () => {
    expect(parseBrief('Product launch for 80 guests in Khobar, Thursday evening, budget 4,000 SAR')).toEqual({
      eventType: 'product-launch',
      guests: 80,
      city: 'Al Khobar',
      budgetSAR: 4000,
      hours: null,
    })
  })

  it('reads hours, other event words and budget written before the number', () => {
    expect(parseBrief('Pop-up for 30 people in Dammam, 5 hours, budget of 2500')).toMatchObject({
      eventType: 'pop-up',
      guests: 30,
      city: 'Dammam',
      budgetSAR: 2500,
      hours: 5,
    })
    expect(parseBrief('fashion photo shoot').eventType).toBe('shoot')
    expect(parseBrief('graduation party').eventType).toBe('graduation')
    expect(parseBrief('birthday pool party').eventType).toBe('pool-party')
    expect(parseBrief('family dinner').eventType).toBe('family-gathering')
    expect(parseBrief('reunion dinner').eventType).toBe('private-gathering')
    expect(parseBrief('hackathon for 60 students').eventType).toBe('hackathon')
    expect(parseBrief('Eid gathering for the family').eventType).toBe('eid-gathering')
    expect(parseBrief('new baby reception').eventType).toBe('new-baby')
    expect(parseBrief('a café for a quiet morning meeting').eventType).toBe('cafe-quiet-hours')
  })

  it('reads Arabic city names', () => {
    expect(parseBrief('ورشة عمل في الظهران').city).toBe('Dhahran')
    expect(parseBrief('حفلة في الخبر').city).toBe('Al Khobar')
    expect(parseBrief('معرض في الدمام').city).toBe('Dammam')
  })

  it('leaves out what it cannot find', () => {
    expect(parseBrief('something nice')).toEqual({ eventType: null, guests: null, city: null, budgetSAR: null, hours: null })
  })
})

describe('effectiveBrief', () => {
  it('lets chosen fields win over the free text', () => {
    const b = effectiveBrief(brief({ guests: 40, freeText: 'launch for 80 guests in Dammam' }))
    expect(b.guests).toBe(40)
    expect(b.city).toBe('Dammam')
    expect(b.eventType).toBe('product-launch')
    expect(parseBrief('brand activation in Khobar').eventType).toBe('brand-activation')
  })
})

describe('matchSpaces', () => {
  const demo = brief({ eventType: 'brand-activation', guests: 80, city: 'Al Khobar', budgetSAR: 4000, date: '2026-12-03' })

  it('leaves out spaces too small for the guests', () => {
    const matches = matchSpaces(demo)
    expect(matches.length).toBeGreaterThan(0)
    for (const m of matches) expect(m.space.capacity).toBeGreaterThanOrEqual(80)
    expect(matches.map((m) => m.space.id)).not.toContain('aqrabiyah-shopfront') // holds 40
  })

  it('ranks spaces in the chosen city that suit the event first', () => {
    const top2 = matchSpaces(demo).slice(0, 2)
    for (const m of top2) {
      expect(m.space.city).toBe('Al Khobar')
      expect(m.space.bestFor).toContain('brand-activation')
    }
  })

  it('prices the event with lib/pricing at the minimum hours when none are given', () => {
    const m = matchSpaces(demo).find((x) => x.space.id === 'rakah-warehouse')!
    const space = getSpace('rakah-warehouse')!
    expect(m.unit).toBe('hour')
    expect(m.quantity).toBe(space.minHours)
    expect(m.total).toBe(priceBooking({ space, unit: 'hour', quantity: space.minHours, addOnIds: [] }).total)
  })

  it('switches to the day rate when it is cheaper than the hours asked for', () => {
    const m = matchSpaces(brief({ hours: 9 })).find((x) => x.space.id === 'rakah-warehouse')!
    expect(m.unit).toBe('day')
    expect(m.reasons[3]).toContain('a full day')
  })

  it('explains the fit in four short reasons', () => {
    const m = matchSpaces(demo)[0]
    expect(m.reasons).toHaveLength(4)
    expect(m.reasons[0]).toMatch(/^Fits 80 guests/)
    expect(m.reasons[3]).toMatch(/^Within budget: SAR/)
  })

  it('flags spaces over budget and names another city', () => {
    const m = matchSpaces(brief({ guests: 80, city: 'Al Khobar', budgetSAR: 1000 }), [getSpace('dammam-industrial-loft')!])[0]
    expect(m.withinBudget).toBe(false)
    expect(m.reasons).toContain('In Dammam, not Khobar')
    expect(m.reasons[3]).toMatch(/^Over budget by SAR/)
  })

  it('returns exactly the three demo spaces, in order, for the scripted demo brief', () => {
    expect(matchSpaces(DEMO_BRIEF).map((m) => m.space.id)).toEqual([...DEMO_SPACE_IDS])
  })

  it.each(DEMO_BRIEFS)('puts $first first for "$text"', ({ text, first }) => {
    const typed = matchSpaces(brief({ freeText: text }))
    expect(typed[0].space.id).toBe(first)
    // The same brief picked step by step on Describe gives the same top match.
    const p = parseBrief(text)
    expect(matchSpaces(brief({ ...p, freeText: '' }))[0].space.id).toBe(first)
  })

  it('only matches licensed spaces (municipal licence and Civil Defense)', () => {
    const ids = matchSpaces(EMPTY_BRIEF).map((m) => m.space.id)
    for (const id of ['dhahran-palm-istiraha', 'old-dammam-heritage', 'dhahran-rooftop-studio']) expect(ids).not.toContain(id)
    const all = matchSpaces(brief({ guests: 20 }), SPACES).map((m) => m.space.id)
    expect(all).not.toContain('dhahran-rooftop-studio') // waiting on Civil Defense
  })

  it('gives a match score out of the points the brief makes possible', () => {
    const [first, ...rest] = matchSpaces(DEMO_BRIEF)
    expect(first.matchPercent).toBe(100) // 10 of 10: guests, event, city, budget
    for (const m of rest) expect(m.matchPercent).toBeLessThanOrEqual(100)
    expect(matchSpaces(brief({ city: 'Dammam' }))[0].matchPercent).toBe(100)
    expect(matchSpaces(EMPTY_BRIEF)[0].matchPercent).toBeNull()
    const over = matchSpaces(brief({ guests: 80, city: 'Al Khobar', budgetSAR: 500 }))[0]
    expect(over.matchPercent).toBeGreaterThanOrEqual(0)
    expect(over.matchPercent).toBeLessThan(100)
  })

  it('reads the typed demo briefs as the events they name', () => {
    expect(DEMO_BRIEFS.map((d) => parseBrief(d.text).eventType)).toEqual(['product-launch', 'conference', 'birthday-party'])
  })

  it('leaves out weak matches far behind the best one', () => {
    const matches = matchSpaces(demo)
    for (const m of matches) expect(m.score).toBeGreaterThanOrEqual(matches[0].score - MAX_SCORE_GAP)
    expect(matches.map((m) => m.space.id)).not.toContain('dhahran-palm-istiraha')
  })

  it('returns at most five spaces, even for an empty brief', () => {
    expect(matchSpaces(EMPTY_BRIEF)).toHaveLength(MAX_MATCHES)
  })

  it('uses the free text when no fields were chosen', () => {
    const matches = matchSpaces(brief({ freeText: 'Product launch for 80 guests in Khobar, budget 4,000 SAR' }))
    expect(matches[0].space.city).toBe('Al Khobar')
    for (const m of matches) expect(m.space.capacity).toBeGreaterThanOrEqual(80)
  })
})

describe('meetsNeeds (Saudi event needs filter)', () => {
  it('passes every space when no needs are asked for', () => {
    expect(SPACES.every((s) => meetsNeeds(s, []))).toBe(true)
  })
  it('needs every asked need, and parking means 10+ spots', () => {
    const villa = getSpace('beach-villa')!
    const office = getSpace('khobar-office-floor')!
    expect(meetsNeeds(villa, ['prayerSpace', 'womenOnly', 'parking'])).toBe(true)
    expect(meetsNeeds(office, ['eveningFriendly'])).toBe(false)
    expect(meetsNeeds(getSpace('aqrabiyah-shopfront')!, ['parking'])).toBe(false)
  })
  it('matches the café for a quiet-hours brief', () => {
    const brief: EventBrief = { ...EMPTY_BRIEF, freeText: 'Café quiet hours meeting for 12 people in Khobar' }
    expect(matchSpaces(brief)[0]?.space.id).toBe('khobar-quiet-cafe')
  })
})

describe('parser upgrades (weekday, time of day, Arabic-Indic digits, must-haves)', () => {
  it('reads Arabic-Indic digits as numbers', () => {
    expect(normalizeDigits('٨٠ ضيف و ٤٬٠٠٠ ريال')).toBe('80 ضيف و 4,000 ريال')
    expect(parseBrief('حفلة عيد ميلاد ٤٠ ضيف في الدمام ٣٠٠٠ ريال')).toMatchObject({ guests: 40, city: 'Dammam', budgetSAR: 3000 })
    expect(parseBrief('۶ ساعات').hours).toBe(6)
  })

  it('reads the day of the week and the time of day', () => {
    expect(parseBriefExtras('Product launch on Thursday evening')).toMatchObject({ weekday: 'Thursday', timeOfDay: 'evening' })
    expect(parseBriefExtras('workshop sat morning').weekday).toBe('Saturday')
    expect(parseBriefExtras('حفلة يوم الخميس مساء')).toMatchObject({ weekday: 'Thursday', timeOfDay: 'evening' })
    // Words that only start like a day are not days.
    expect(parseBriefExtras('wedding with friends this month')).toMatchObject({ weekday: null, timeOfDay: null })
  })

  it('reads must-have words as the Matches filters, in filter order', () => {
    expect(parseBriefExtras('Need parking, a prayer room and a women only section').needs).toEqual(['prayerSpace', 'womenOnly', 'parking'])
    expect(parseBriefExtras("separate men's and women's areas").needs).toEqual(['separateAreas'])
    expect(parseBriefExtras('evening party').needs).toEqual([])
  })

  it('finds the next given weekday, never today', () => {
    expect(nextWeekday('Thursday', new Date(2026, 11, 3))).toBe('2026-12-10') // 3 Dec 2026 is a Thursday
    expect(nextWeekday('Saturday', new Date(2026, 11, 3))).toBe('2026-12-05')
  })
})

describe('per-criterion results (match ring and Why sheet)', () => {
  it('gives four checks in order, all met for the top demo match', () => {
    const [first] = matchSpaces(DEMO_BRIEF)
    expect(first.criteria.map((c) => c.key)).toEqual(['guests', 'event', 'city', 'budget'])
    expect(first.criteria.every((c) => c.met === true)).toBe(true)
    expect(fitCount(first)).toEqual({ met: 4, asked: 4 })
  })

  it('marks checks the brief did not ask about as not asked', () => {
    const m = matchSpaces(brief({ guests: 30 }))[0]
    expect(m.criteria.map((c) => c.met)).toEqual([true, null, null, null])
    expect(fitCount(m)).toEqual({ met: 1, asked: 1 })
  })

  it('names what is missed: another city and over budget', () => {
    const m = matchSpaces(brief({ guests: 80, city: 'Al Khobar', budgetSAR: 1000, eventType: 'conference' }), [getSpace('dammam-industrial-loft')!])[0]
    const by = Object.fromEntries(m.criteria.map((c) => [c.key, c]))
    expect(by.city).toMatchObject({ met: false, label: 'In Dammam, not Al Khobar' })
    expect(by.budget.met).toBe(false)
    expect(by.budget.label).toMatch(/^Over budget by SAR/)
    expect(fitCount(m).asked).toBe(4)
  })
})

describe('matchStats (thinking steps use real counts)', () => {
  it('counts details, spaces checked, licensed, too small and ranked', () => {
    const st = matchStats(DEMO_BRIEF)
    expect(st.details).toBe(4)
    expect(st.checked).toBe(SPACES.length)
    expect(st.licensed).toBeLessThan(st.checked)
    expect(st.tooSmall).toBeGreaterThan(0)
    expect(st.ranked).toBe(matchSpaces(DEMO_BRIEF).length)
  })
})

describe('briefChips', () => {
  it('lists Event, Guests, City, Budget and Hours in order, missing ones as ghosts', () => {
    const chips = briefChips(brief({ freeText: 'Product launch for 80 guests in Khobar, Thursday evening, about 4,000 SAR' }))
    expect(chips.map((c) => c.key)).toEqual(['event', 'guests', 'city', 'budget', 'hours', 'when'])
    expect(chips.map((c) => c.value)).toEqual(['Product launch', '80 guests', 'Al Khobar', 'Up to SAR 4,000', null, 'Thursday evening'])
    expect(foundCount(chips)).toBe(5)
    expect(briefStatus(chips)).toBe('Understood: product launch, 80 guests, al khobar, up to sar 4,000, thursday evening. Missing: hours.')
  })

  it('lets a chip set by hand win over the typed text', () => {
    const chips = briefChips(brief({ guests: 40, freeText: 'launch for 80 guests' }))
    expect(chips[1]).toMatchObject({ value: '40 guests', edited: true })
    expect(chips[0]).toMatchObject({ value: 'Product launch', edited: false })
  })

  it('summarises the brief in one line', () => {
    expect(briefSummary(DEMO_BRIEF)).toBe('Looking for a product launch venue for 80 guests in Al Khobar, up to SAR 4,000.')
    expect(briefSummary(EMPTY_BRIEF)).toBe('Looking for a venue.')
  })

  it('writes the Why sentence from met and missed checks', () => {
    expect(whySentence([{ key: 'guests', met: true }, { key: 'city', met: true }, { key: 'budget', met: false }])).toBe('Strong on size and location, but over budget.')
    expect(whySentence([{ key: 'guests', met: true }, { key: 'event', met: null }])).toBe('Strong on size.')
  })

  it('reads at least three details from every example and sample voice sentence', () => {
    for (const text of [...EXAMPLE_SENTENCES, ...SAMPLE_VOICE_SENTENCES]) {
      expect(foundCount(briefChips(brief({ freeText: text })))).toBeGreaterThanOrEqual(3)
    }
  })

  it('lands the first sample voice request on the scripted demo spaces', () => {
    expect(matchSpaces(brief({ freeText: SAMPLE_VOICE_SENTENCES[0] })).map((m) => m.space.id)).toEqual([...DEMO_SPACE_IDS])
  })
})
