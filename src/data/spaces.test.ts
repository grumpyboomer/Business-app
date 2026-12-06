import { describe, expect, it } from 'vitest'
import { CITIES, EVENT_TYPES, SPACE_TYPES, type EventType } from '../config/business'
import { emptyPhotoPath, hasPhotos, heroShot, previewEventFor, previewEvents, previewPath } from '../lib/photos'
import { CATALOGUE, HOUSE_ITEM_IDS } from './catalogue'
import { fitsBookableHours, toMinutes } from '../lib/hours'
import { isSmallRoom, SMALL_ROOM_MIN_HOURS } from './spaceRules'
import { SPACES, getSpace } from './spaces'
import { AMENITY_TAG_IDS } from './types'

/** Guards the sample data so a quick edit before the demo can't break a screen. */
describe('sample spaces', () => {
  it('have unique ids that getSpace finds', () => {
    const ids = SPACES.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(getSpace(id)?.id).toBe(id)
    expect(getSpace('does-not-exist')).toBeUndefined()
  })

  it('cover every launch city and every space type', () => {
    for (const c of CITIES) expect(SPACES.some((s) => s.city === c)).toBe(true)
    for (const t of SPACE_TYPES) expect(SPACES.some((s) => s.type === t)).toBe(true)
  })

  it.each(SPACES)('$id has sane numbers and text', (s) => {
    expect(s.capacity).toBeGreaterThan(0)
    expect(s.sizeSqm).toBeGreaterThan(0)
    expect(Number.isInteger(s.minHours) && s.minHours >= 1).toBe(true)
    expect(s.pricePerHour).toBeGreaterThan(0)
    // A day must cost more than the minimum booking, and less than 12 hours at the hourly rate.
    expect(s.pricePerDay).toBeGreaterThan(s.pricePerHour * s.minHours)
    expect(s.pricePerDay).toBeLessThan(s.pricePerHour * 12)
    expect(s.bestFor.length).toBeGreaterThan(0)
    for (const e of s.bestFor) expect(EVENT_TYPES).toContain(e)
    expect(s.highlights.length).toBeGreaterThan(0)
    expect(s.sampleRating).toBeGreaterThanOrEqual(1)
    expect(s.sampleRating).toBeLessThanOrEqual(5)
  })

  it.each(SPACES)('$id has bookable hours, a fair off-peak rate, Private or Shared and amenity tags', (s) => {
    // Rentable hours: each weekday in one window at most, inside 08:00–23:00, long enough for the minimum.
    const hours = s.bookableHours ?? []
    expect(hours.length).toBeGreaterThan(0)
    const days = hours.flatMap((w) => w.days)
    expect(new Set(days).size).toBe(days.length)
    for (const w of hours) {
      expect(toMinutes(w.from)).toBeGreaterThanOrEqual(toMinutes('08:00'))
      expect(toMinutes(w.to)).toBeLessThanOrEqual(toMinutes('23:00'))
      expect(toMinutes(w.to) - toMinutes(w.from)).toBeGreaterThanOrEqual(s.minHours * 60)
    }
    // Off-peak: cheaper, and only inside the bookable hours.
    if (s.offPeak) {
      expect(s.offPeak.pricePerHour).toBeLessThan(s.pricePerHour)
      expect(s.offPeak.pricePerHour).toBeGreaterThanOrEqual(s.pricePerHour * 0.7)
      for (const w of s.offPeak.hours) {
        for (const d of w.days) {
          const date = `2026-12-${String(6 + d).padStart(2, '0')}` // 6 Dec 2026 is a Sunday
          expect(fitsBookableHours(s, date, w.from, (toMinutes(w.to) - toMinutes(w.from)) / 60)).toBe(true)
        }
      }
    }
    expect(['private', 'shared']).toContain(s.privacy?.kind)
    expect(s.privacy?.note).toBeTruthy()
    expect(s.amenityTags?.length).toBeGreaterThan(0)
    for (const t of s.amenityTags ?? []) expect(AMENITY_TAG_IDS).toContain(t.id)
    // Small rooms book from 2 hours; event spaces keep 5.
    expect(s.minHours).toBe(isSmallRoom(s) ? SMALL_ROOM_MIN_HOURS : 5)
  })
})

/** Every image the data declares exists in public/, so no screen shows a broken image at the demo. */
describe('example images', () => {
  const files = new Set(Object.keys(import.meta.glob('../../public/{spaces,previews}/**/*.jpg')).map((k) => k.replace('../../public/', './')))
  const withPhotos = SPACES.filter(hasPhotos)

  it('cover every space, so no Explore card shows an empty thumbnail', () => {
    expect(withPhotos.map((s) => s.id)).toEqual(SPACES.map((s) => s.id))
  })

  it.each(withPhotos)('$id: angles 1..n, alt text, and every file exists', (s) => {
    expect(s.photos.map((a) => a.n)).toEqual(s.photos.map((_, k) => k + 1))
    for (const a of s.photos) {
      expect(a.alt.length).toBeGreaterThan(20)
      expect(files).toContain(emptyPhotoPath(s, a.n))
      for (const [e, alt] of Object.entries(a.previews)) {
        expect(alt).toMatch(/^AI set-up preview/)
        expect(files).toContain(previewPath(s, e as EventType, a.n))
      }
    }
    expect(s.photos.some((a) => a.n === (s.heroAngle ?? 1))).toBe(true)
  })

  it('falls back to the first preview the space has', () => {
    const villa = getSpace('beach-villa')!
    // Pool day is "coming later", so its preview is not offered.
    expect(previewEvents(villa)).toEqual(['birthday-party', 'engagement', 'team-retreat'])
    expect(previewEventFor(villa, 'pool-party')).toBe('birthday-party')
    expect(previewEventFor(villa, 'conference')).toBe('birthday-party')
    expect(heroShot(villa, 'engagement')).toEqual({ angle: 3, event: 'engagement' })
    expect(heroShot(getSpace('rakah-warehouse')!, 'conference')).toEqual({ angle: 2, event: 'product-launch' })
  })
})

describe('catalogue', () => {
  it('has unique ids and positive vendor costs (or null for "priced by the vendor")', () => {
    expect(new Set(CATALOGUE.map((a) => a.id)).size).toBe(CATALOGUE.length)
    for (const a of CATALOGUE) expect(a.vendorCost === null || a.vendorCost > 0).toBe(true)
  })

  it('keeps the five original add-ons as Masa7a Essentials items at the same prices', () => {
    const house = HOUSE_ITEM_IDS.map((id) => CATALOGUE.find((i) => i.id === id)!)
    expect(house.map((i) => [i.id, i.vendorId, i.vendorCost, i.unit])).toEqual([
      ['furniture', 'masa7a-house', 480, 'booking'],
      ['lighting', 'masa7a-house', 360, 'booking'],
      ['av', 'masa7a-house', 440, 'booking'],
      ['cleaning', 'masa7a-house', 240, 'booking'],
      ['security', 'masa7a-house', 64, 'hour'],
    ])
  })
})
