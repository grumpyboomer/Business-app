import { describe, expect, it } from 'vitest'
import { EXPLORE_CATEGORIES, EXPLORE_CATEGORY_IDS, exploreCategory } from '../config/exploreCategories'
import { EVENT_GROUPS } from '../config/business'
import { spaceSuitsEvent, WORLDS } from '../config/occasions'
import { getSpace, SPACES } from '../data/spaces'
import { activeFilterCount, isGoodFit, NO_FILTERS, passesFilters, pinLabel, pinState, spaceInCategory, subChipsFor } from './exploreFilters'
import { EMPTY_BRIEF, INITIAL_JOURNEY, journeyReducer } from './journey'
import { isLicensed } from './licences'
import { criteriaFor, type Criterion } from './match'

/** Map view spec: AC6–AC8, AC17–AC18, AC27, and the journey additions. */
const ids = (f: Partial<typeof NO_FILTERS>, fits?: Record<string, Criterion[]>) =>
  SPACES.filter((s) => passesFilters(s, { ...NO_FILTERS, ...f }, fits)).map((s) => s.id)

describe('filters (AC17–AC18)', () => {
  it('no filters keep all 11 spaces, licensed or not', () => {
    expect(ids({})).toHaveLength(SPACES.length)
  })

  it('guests, price, setting and event each narrow the list', () => {
    for (const id of ids({ guests: 100 })) expect(getSpace(id)!.capacity).toBeGreaterThanOrEqual(100)
    for (const id of ids({ maxPrice: 200 })) expect(getSpace(id)!.pricePerHour).toBeLessThanOrEqual(200)
    for (const id of ids({ setting: 'indoor' })) expect(getSpace(id)!.indoor).toBe(true)
    expect(ids({ event: 'workshop' }).length).toBeLessThan(SPACES.length)
  })

  it('"Available today" shows only licensed spaces marked free today', () => {
    const today = ids({ freeToday: true })
    expect(today.length).toBeGreaterThan(0)
    for (const id of today) expect(getSpace(id)!.freeToday && isLicensed(getSpace(id)!)).toBe(true)
  })

  it('AC18: impossible filters match nothing; the count badge counts what is on', () => {
    expect(ids({ guests: 5000 })).toEqual([])
    expect(activeFilterCount({ ...NO_FILTERS, guests: 50, freeToday: true })).toBe(2)
    expect(activeFilterCount({ ...NO_FILTERS, goodFits: true })).toBe(0)
    expect(activeFilterCount({ ...NO_FILTERS, goodFits: true }, true)).toBe(1)
  })
})

describe('match rings (AC27)', () => {
  const brief = { ...EMPTY_BRIEF, eventType: 'workshop' as const, guests: 120, city: 'Al Khobar' as const, budgetSAR: 3000 }
  const fits = Object.fromEntries(SPACES.map((s) => [s.id, criteriaFor(s, brief)]))

  it('every space gets four checks; a space too small fails only the guests check', () => {
    for (const s of SPACES) expect(fits[s.id].map((c) => c.key)).toEqual(['guests', 'event', 'city', 'budget'])
    const cafe = fits['khobar-quiet-cafe']
    expect(cafe.find((c) => c.key === 'guests')!.met).toBe(false)
  })

  it('"Good fits only" hides spaces meeting fewer than 3 of 4, and spaces not yet licensed', () => {
    const good = ids({ goodFits: true }, fits)
    expect(good.length).toBeGreaterThan(0)
    for (const id of good) {
      expect(isGoodFit(fits[id])).toBe(true)
      expect(isLicensed(getSpace(id)!)).toBe(true)
    }
  })
})

describe('pin state (AC6–AC8)', () => {
  const rakah = getSpace('rakah-warehouse')!
  const soon = SPACES.find((s) => !isLicensed(s))!

  it('selected wins over viewed; unlicensed spaces are "soon"; saved and fit ride along', () => {
    const base = { selectedId: null, viewedIds: [] as string[], savedIds: [] as string[] }
    expect(pinState(rakah, base).kind).toBe('default')
    expect(pinState(rakah, { ...base, viewedIds: [rakah.id] }).kind).toBe('viewed')
    expect(pinState(rakah, { ...base, viewedIds: [rakah.id], selectedId: rakah.id }).kind).toBe('selected')
    expect(pinState(soon, base).kind).toBe('soon')
    expect(pinState(rakah, { ...base, savedIds: [rakah.id] }).saved).toBe(true)
  })

  it('AC7: the label carries name, price, district and state', () => {
    const s = { kind: 'viewed' as const, saved: true, fit: { met: 3, asked: 4 } }
    expect(pinLabel(rakah, s, 'SAR 450')).toBe('The Rakah Warehouse, SAR 450 an hour, Al Rakah, saved, viewed, fits 3 of 4')
    expect(pinLabel(soon, pinState(soon, { selectedId: null, viewedIds: [], savedIds: [] }), 'SAR 1')).toMatch(/coming soon/)
  })
})

describe('journey: Explore state', () => {
  it('setExplore patches, markViewed adds once, reset clears it all', () => {
    let s = journeyReducer(INITIAL_JOURNEY, { type: 'setExplore', patch: { view: 'map', selectedId: 'rakah-warehouse', camera: { lng: 50.2, lat: 26.3, zoom: 12 } } })
    s = journeyReducer(s, { type: 'markViewed', spaceId: 'rakah-warehouse' })
    expect(journeyReducer(s, { type: 'markViewed', spaceId: 'rakah-warehouse' })).toBe(s)
    expect(journeyReducer(s, { type: 'markViewed', spaceId: 'nope' })).toBe(s)
    expect(s.explore).toMatchObject({ view: 'map', selectedId: 'rakah-warehouse', viewedIds: ['rakah-warehouse'] })
    expect(journeyReducer(s, { type: 'reset' }).explore).toEqual(INITIAL_JOURNEY.explore)
  })
})

/** Explore top category doors (6 Dec, Baraa; config/exploreCategories.ts, pilot): 🎉 Events · 🙂 Personal · 🎬 Production. */
describe('category doors', () => {
  const doorsOf = (event: string) => EXPLORE_CATEGORIES.filter((d) => d.items.some((i) => i.event === event)).map((d) => d.id)

  it('has exactly three doors: Events, Personal, Production', () => {
    expect(EXPLORE_CATEGORIES.map((d) => d.label)).toEqual(['Events', 'Personal', 'Production'])
  })

  it('lets an occasion sit behind two doors (workshops; birthdays)', () => {
    expect(doorsOf('workshop')).toEqual(['events', 'production'])
    expect(doorsOf('birthday-party')).toEqual(['events', 'personal'])
    for (const id of EXPLORE_CATEGORY_IDS) {
      const events = exploreCategory(id).items.map((i) => i.event)
      expect(new Set(events).size).toBe(events.length)
    }
  })

  it('a space shows behind a door when it suits any occasion on its list, and a shared space shows behind both', () => {
    for (const id of EXPLORE_CATEGORY_IDS) {
      const behind = ids({ category: id })
      expect(behind.length).toBeGreaterThan(0)
      for (const s of SPACES) {
        const fits = exploreCategory(id).items.some((i) => spaceSuitsEvent(s.bestFor, i.event))
        expect(behind.includes(s.id)).toBe(fits)
        expect(spaceInCategory(s, id)).toBe(fits)
      }
    }
    const workshopSpaces = ids({ event: 'workshop' })
    for (const id of workshopSpaces) {
      expect(ids({ category: 'events' })).toContain(id)
      expect(ids({ category: 'production' })).toContain(id)
    }
  })

  it('a sub-chip narrows its door and never leads to an empty list', () => {
    for (const id of EXPLORE_CATEGORY_IDS) {
      const subs = subChipsFor(id, SPACES)
      expect(subs.length).toBeGreaterThan(0)
      for (const s of subs) {
        const narrowed = ids({ category: id, event: s.event })
        expect(narrowed.length).toBeGreaterThan(0)
        for (const sid of narrowed) expect(ids({ category: id })).toContain(sid)
      }
    }
    expect(subChipsFor('events', SPACES).slice(0, 2).map((s) => s.label)).toEqual(['Workshops', 'Conferences'])
  })

  it('clearing the chip brings back every space; a door with or without a sub-chip counts as one filter', () => {
    expect(ids({ category: null, event: null })).toHaveLength(SPACES.length)
    expect(activeFilterCount({ ...NO_FILTERS, category: 'personal' })).toBe(1)
    expect(activeFilterCount({ ...NO_FILTERS, category: 'personal', event: 'birthday-party' })).toBe(1)
  })

  it('shows the business world as "Events" in Find and the owner listing (ids unchanged)', () => {
    expect(WORLDS.find((w) => w.id === 'business')?.label).toBe('Events')
    expect(EVENT_GROUPS[0].label).toBe('Events')
  })
})