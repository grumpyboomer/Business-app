import { describe, expect, it } from 'vitest'
import { CHOICE_GROUPS, OCCASION_IDS, OCCASIONS } from '../config/occasions'
import { CATALOGUE } from '../data/catalogue'
import { SPACE_RULES } from '../data/spaceRules'
import { getSpace } from '../data/spaces'
import { bookingCatalogue } from './journey'
import { applyCatalogueEdits, buildTimeline, firstIncomplete, fitWarnings, groupRequired, groupState, resolveOptions, togglePick } from './options'
import { priceBooking } from './pricing'

/** Acceptance criteria from Research/Makanat benchmark/features/04-feature-spec.md. */
const rooftop = getSpace('corniche-rooftop')!
const rules = SPACE_RULES['corniche-rooftop']
const base = { space: rooftop, date: '2026-12-30', today: '2026-12-05', rules }
const tagsOf = (ids: string[]) => new Set(CATALOGUE.filter((i) => ids.includes(i.id)).flatMap((i) => i.tags))

describe('resolveOptions', () => {
  it('AC1: a movie night offers only snacks, sound, seating and care', () => {
    const r = resolveOptions({ ...base, occasion: 'team-movie-night' })
    const tags = tagsOf(r.offered.map((o) => o.item.id))
    for (const t of tags) expect(['snacks', 'av-basic', 'seating', 'care']).toContain(t)
    for (const t of ['identity', 'meal', 'gear', 'crew']) expect(tags.has(t as never)).toBe(false)
  })

  it('AC2: a year-end celebration offers identity, food, capture and entertainment, and differs by 5+ items', () => {
    const movie = resolveOptions({ ...base, occasion: 'team-movie-night' }).offered.map((o) => o.item.id)
    const party = resolveOptions({ ...base, occasion: 'year-end-celebration' }).offered.map((o) => o.item.id)
    const tags = tagsOf(party)
    for (const t of ['identity', 'hospitality', 'capture', 'entertainment']) expect(tags.has(t as never)).toBe(true)
    const diff = new Set([...movie.filter((x) => !party.includes(x)), ...party.filter((x) => !movie.includes(x))])
    expect(diff.size).toBeGreaterThanOrEqual(5)
  })

  it('AC3: a space with no outside vendors offers only its own and Masa7a items', () => {
    const r = resolveOptions({ ...base, occasion: 'year-end-celebration', rules: { ...rules, vendorPolicy: 'no-outside-vendors' } })
    for (const o of r.offered) expect(['masa7a-house', 'host']).toContain(o.item.vendorId)
    expect(r.policyNote).toMatch(/own services/)
  })

  it('AC4: an item that needs three-phase power is hidden where the space lacks it', () => {
    const r = resolveOptions({ ...base, occasion: 'product-launch', rules: { ...rules, facilities: { ...rules.facilities, threePhase: false } } })
    expect(r.offered.some((o) => o.item.id === 'led-wall')).toBe(false)
    const h = r.hidden.find((x) => x.item.id === 'led-wall')
    if (h) expect(h.reason).toMatch(/space-lacks-need|space-policy|not-for-occasion/)
  })

  it('AC11: items that need more notice are greyed, not hidden', () => {
    const r = resolveOptions({ ...base, occasion: 'year-end-celebration', date: '2026-12-07' })
    const badges = r.offered.find((o) => o.item.id === 'name-badges')
    expect(badges?.unavailable).toBe("Needs 3 days' notice")
    const coffee = r.offered.find((o) => o.item.id === 'saudi-coffee')
    expect(coffee?.unavailable).toBeNull()
  })

  it('AC19: an item the vendor switched off is no longer offered', () => {
    const catalogue = applyCatalogueEdits({ 'name-badges': { active: false } })
    const r = resolveOptions({ ...base, occasion: 'year-end-celebration', catalogue })
    expect(r.offered.some((o) => o.item.id === 'name-badges')).toBe(false)
    expect(r.hidden.find((h) => h.item.id === 'name-badges')?.reason).toBe('switched-off')
  })
})

describe('choice groups', () => {
  const g = CHOICE_GROUPS['event-identity']

  it('AC5: pick 2 of up to 4 is optional; one pick notes the free one left, a third pick costs 750 × 1.2', () => {
    expect(groupState(g, []).complete).toBe(true)
    expect(groupState(g, []).count).toBe('Optional')
    expect(groupState(g, ['welcome-signage']).hint).toBeNull()
    expect(groupState(g, ['welcome-signage']).note).toBe('You can choose 1 more at no extra cost.')
    expect(groupState(g, ['welcome-signage', 'printed-materials']).complete).toBe(true)
    const price = (picks: string[]) => priceBooking({ space: rooftop, unit: 'hour', quantity: 5, choices: { 'event-identity': picks }, guests: 40 }).total
    expect(price(['welcome-signage', 'printed-materials', 'digital-assets']) - price(['welcome-signage', 'printed-materials'])).toBe(900)
  })

  it('AC6: a full group does not take another pick', () => {
    const four = g.options.slice(0, 4).map((o) => o.id)
    expect(togglePick(g, four, g.options[4]?.id ?? 'x')).toBeNull()
    expect(togglePick(g, four, four[0])).toEqual(four.slice(1))
  })
})

describe('pricing with catalogue items', () => {
  it('AC7: Saudi coffee for 60 guests is 60 × 18 × 1.2', () => {
    const b = priceBooking({ space: rooftop, unit: 'hour', quantity: 5, items: [{ itemId: 'saudi-coffee', qty: 60 }] })
    const line = b.addOnLines.find((l) => l.id === 'saudi-coffee')!
    expect(line.label).toBe('Saudi coffee and dates · 60 people')
    expect(line.amount).toBe(1296)
  })

  it('AC9: lines add up and platform revenue is commission + fee + margin', () => {
    const b = priceBooking({ space: rooftop, unit: 'hour', quantity: 5, items: [{ itemId: 'saudi-coffee', qty: 60 }, { itemId: 'welcome-signage', qty: 2 }] })
    const lines = b.spaceLine.amount + b.addOnLines.reduce((s, l) => s + l.amount, 0)
    expect(b.subtotal).toBe(lines)
    const margin = b.addOnLines.reduce((s, l) => s + l.amount - (l.vendorCost ?? 0), 0)
    expect(b.platformRevenue).toBe(b.commission + b.serviceFee + margin)
  })
})

describe('event-day timeline', () => {
  it('AC21: a 90-minute set-up at a space open 60 minutes early is flagged with fixes', () => {
    const access = { earliestArrivalMin: 60, latestDepartureMin: 30, loadingBay: true }
    const visits = [{ vendorId: 'sada-av', setupMinutes: 90, packDownMinutes: 60 }]
    const t = buildTimeline({ start: '16:00', end: '21:00', access, visits })
    expect(t.windowFrom).toBe('15:00')
    expect(t.rows[0].arrive).toBe('15:00')
    expect(t.rows[0].setupShortBy).toBeGreaterThan(0)
    const w = fitWarnings(t, visits, { unit: 'hour', quantity: 5, startTime: '16:00', endTime: '21:00' })
    expect(w[0].message).toMatch(/needs 90 min to set up; the space opens to vendors at 15:00/)
    expect(w[0].fixes.length).toBeGreaterThan(0)
  })

  it('AC24: with no loading bay, overlapping arrivals are spread 15 minutes apart', () => {
    const access = { earliestArrivalMin: 60, latestDepartureMin: 30, loadingBay: false }
    const visits = [
      { vendorId: 'dana-print', setupMinutes: 15, packDownMinutes: 10 },
      { vendorId: 'qahwa-cart', setupMinutes: 15, packDownMinutes: 10 },
    ]
    const t = buildTimeline({ start: '16:00', end: '21:00', access, visits })
    expect(t.staggered).toBe(true)
    expect(t.rows[0].arrive).not.toBe(t.rows[1].arrive)
  })
})

describe('BK-A: paid picks are optional, free defining choices stay required', () => {
  it('only the free film group is required', () => {
    for (const g of Object.values(CHOICE_GROUPS)) expect(groupRequired(g)).toBe(g.id === 'film')
  })

  it('AC-A3: the film hint names the field', () => {
    expect(groupState(CHOICE_GROUPS.film, []).hint).toBe('Pick 1 film')
    expect(groupState(CHOICE_GROUPS.film, ['sandline']).complete).toBe(true)
  })

  it.each(OCCASION_IDS.map((id) => [id]))('%s: zero picks blocks only for a free required group', (id) => {
    const r = resolveOptions({ ...base, occasion: id })
    const miss = firstIncomplete(r.choiceGroups, {})
    const hasFreeRequired = OCCASIONS[id].choiceGroups.some((gid) => groupRequired(CHOICE_GROUPS[gid]))
    if (hasFreeRequired) expect(miss?.message).toMatch(/^Pick \d /)
    else expect(miss).toBeNull()
  })

  it('AC-A1/AC-A4: zero picks add nothing; one team-experience pick still costs SAR 1,800', () => {
    const p = (picks: string[]) => priceBooking({ space: rooftop, unit: 'hour', quantity: 5, choices: { 'team-experience': picks }, guests: 40 })
    expect(p([]).addOnLines).toHaveLength(0)
    expect(p(['coffee-roasting']).addOnLines[0].amount).toBe(1800)
  })
})

describe('resolveOptions with the booking catalogue', () => {
  it('lists the host extras once, even though bookingCatalogue() already holds them', () => {
    const cafe = getSpace('khobar-quiet-cafe')!
    for (const occasion of OCCASION_IDS) {
      const r = resolveOptions({ space: cafe, occasion, date: '2026-12-30', today: '2026-12-05', rules: SPACE_RULES['khobar-quiet-cafe'], catalogue: bookingCatalogue('khobar-quiet-cafe') })
      const ids = [...r.offered.map((o) => o.item.id), ...r.hidden.map((h) => h.item.id)]
      expect(new Set(ids).size).toBe(ids.length)
      const listed = r.groups.flatMap((g) => g.items.map((o) => o.item.id))
      expect(new Set(listed).size).toBe(listed.length)
    }
  })
})
