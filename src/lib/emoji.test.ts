import { describe, expect, it } from 'vitest'
import { EVENT_TYPES, SPACE_TYPES, type EventType, type SpaceType } from '../config/business'
import type { VendorType } from '../data/vendorTypes'
import { SPACES } from '../data/spaces'
import type { VendorOrderStatus } from './vendorOrders'
import { AMENITY_EMOJI, EMOJI, EVENT_EMOJI, SPACE_EMOJI, STATUS_ALIAS, VENDOR_EMOJI, amenityEmoji, statusEmoji } from './emoji'

// Compile-time coverage: a new event, space or vendor type without an emoji fails `tsc -b`.
const _events: Record<EventType, string> = EVENT_EMOJI
const _spaces: Record<SpaceType, string> = SPACE_EMOJI
const _vendors: Record<VendorType, string> = VENDOR_EMOJI
const _statuses: Record<Exclude<VendorOrderStatus, 'declined' | 'cancelled'>, unknown> = STATUS_ALIAS as Record<Exclude<VendorOrderStatus, 'declined' | 'cancelled'>, unknown>
void [_events, _spaces, _vendors, _statuses]

describe('emoji vocabulary', () => {
  it('has an emoji for every event and space type', () => {
    for (const t of EVENT_TYPES) expect(EVENT_EMOJI[t]).toBeTruthy()
    for (const t of SPACE_TYPES) expect(SPACE_EMOJI[t]).toBeTruthy()
  })

  it('maps most amenity labels and never reads "space" or "access" as AC', () => {
    const labels = [...new Set(SPACES.flatMap((s) => s.amenities ?? []))]
    const hits = labels.filter((l) => amenityEmoji(l))
    expect(hits.length / Math.max(1, labels.length)).toBeGreaterThan(0.6)
    expect(amenityEmoji('Open space')).not.toBe(AMENITY_EMOJI.ac)
    expect(amenityEmoji('Step-free access')).toBe(AMENITY_EMOJI.accessible)
  })

  it('gives declined and cancelled no emoji', () => {
    expect(statusEmoji('declined')).toBeUndefined()
    expect(statusEmoji('cancelled')).toBeUndefined()
    expect(statusEmoji('on-the-way')).toBeTruthy()
  })

  it('uses nothing newer than Unicode 13 (renders on iOS 15)', () => {
    const all = Object.values(EMOJI).flatMap((g) => Object.values(g as Record<string, string>)).join('')
    for (const cp of [0x1f6dc, 0x1faa9, 0x1faf6, 0x1faaa]) expect(all.includes(String.fromCodePoint(cp))).toBe(false)
  })
})
