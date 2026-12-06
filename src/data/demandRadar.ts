import type { EventType, SpaceType } from '../config/business'

/**
 * Demand Radar signals (Pello comparison port 2, 6 Dec 2026): what renters near the demo host's
 * spaces searched for in the last 7 days, and when. Fictional demo figures for the BUS 200 Expo
 * (December, the busy season); nothing is measured.
 */

export type DemandLevel = 'high' | 'rising' | 'steady'

export interface DemandSignal {
  event: EventType
  /** When renters want it: days and hours, "Thu–Sat · 19:00–23:00". No overnight stays. */
  when: string
  level: DemandLevel
  /** Searches on Masa7a within 5 km in the last 7 days (demo figure). */
  searches: number
  /** Usual group size. */
  guests: [min: number, max: number]
  /** Open to the public or ticketed: needs a GEA event permit (lib/permits.ts). */
  isPublic: boolean
  /** The kinds of space these renters pick. */
  fits: readonly SpaceType[]
  /** Why now, in a few words. */
  why: string
}

export const DEMAND_SIGNALS: readonly DemandSignal[] = [
  { event: 'birthday-party', when: 'Fri–Sat · 17:00–22:00', level: 'high', searches: 54, guests: [20, 60], isPublic: false, fits: ['rooftop', 'cafe', 'shop', 'studio', 'heritage'], why: 'School holidays start in two weeks' },
  { event: 'product-launch', when: 'Thu–Sat · 19:00–23:00', level: 'high', searches: 46, guests: [60, 120], isPublic: true, fits: ['rooftop', 'warehouse', 'shop', 'studio'], why: 'Brands launching before the new year' },
  { event: 'company-gathering', when: 'Wed–Thu · 18:00–22:00', level: 'rising', searches: 41, guests: [40, 100], isPublic: false, fits: ['rooftop', 'warehouse', 'office', 'heritage'], why: 'Year-end team dinners' },
  { event: 'workshop', when: 'Sun–Tue · 13:00–17:00', level: 'rising', searches: 38, guests: [15, 30], isPublic: false, fits: ['cafe', 'office', 'studio', 'shop', 'warehouse'], why: 'Companies book training before the year closes' },
  { event: 'friends-gathering', when: 'Thu · 20:00–24:00', level: 'steady', searches: 31, guests: [10, 30], isPublic: false, fits: ['rooftop', 'cafe', 'farm', 'beach-house'], why: 'Cool evenings outdoors' },
  { event: 'family-gathering', when: 'Fri · 16:00–22:00', level: 'steady', searches: 29, guests: [20, 50], isPublic: false, fits: ['rooftop', 'farm', 'heritage', 'beach-house'], why: 'Weekend family time' },
  { event: 'cafe-quiet-hours', when: 'Sun–Wed · 14:00–18:00', level: 'rising', searches: 24, guests: [8, 20], isPublic: false, fits: ['cafe'], why: 'Teams want a quiet room off-site' },
  { event: 'photo-shoot', when: 'Sun–Wed · 08:00–14:00', level: 'steady', searches: 22, guests: [5, 12], isPublic: false, fits: ['studio', 'rooftop', 'warehouse', 'shop', 'heritage'], why: 'Morning light, before the heat' },
  { event: 'pop-up', when: 'Thu–Sat · 16:00–23:00', level: 'rising', searches: 19, guests: [30, 80], isPublic: true, fits: ['shop', 'warehouse', 'cafe'], why: 'Winter markets and brand stalls' },
]
