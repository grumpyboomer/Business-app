import type { City, EventType, SpaceType } from '../config/business'

/** A weekly window: `days` 0 = Sunday … 6 = Saturday, from `from` to `to` ('HH:MM') on the same day. */
export interface WeeklyWindow {
  days: number[]
  from: string
  to: string
}

/** Structured amenities shown as tags on the space page (and filterable). Prayer space stays in `saudiNeeds`. */
export const AMENITY_TAG_IDS = ['wifi', 'screen', 'sound', 'whiteboard', 'kitchen', 'parking', 'lift', 'step-free', 'family-section', 'outdoor', 'soundproofed', 'no-smoking', 'smoking-area'] as const
export type AmenityTagId = (typeof AMENITY_TAG_IDS)[number]
export interface AmenityTag {
  id: AmenityTagId
  /** A short fact after the label, e.g. "B1–B2" for parking. */
  detail?: string
}

export interface Space {
  id: string
  /** Always fictional. The UI must show the "Example" badge on every space. */
  name: string
  type: SpaceType
  city: City
  district: string
  /**
   * Optional demo map link. It opens Google Maps on the district, never on a building, because
   * every space here is fictional. The UI labels it as a demo.
   */
  mapUrl?: string
  sizeSqm: number
  /** Standing / mingling capacity. */
  capacity: number
  pricePerHour: number
  pricePerDay: number
  minHours: number
  /** Licences we have checked. Only spaces with both can be listed and matched (legal check). */
  licences: { municipal: boolean; civilDefense: boolean }
  /** REGA ad licence number shown on the listing (placeholder); null until the listing can go live. */
  regaAdLicence: string | null
  /** Event types this space suits best; drives matching and "why it fits". */
  bestFor: EventType[]
  amenities: string[]
  /** Short, plain description in the brand voice. */
  summary: string
  /** Facts the matcher can quote in "why it fits". */
  highlights: string[]
  indoor: boolean
  /** An indoor space that also has outdoor areas (pool deck, terrace, beach). */
  alsoOutdoor?: boolean
  airConditioned: boolean
  parkingSpots: number
  /**
   * Things that matter for events in Saudi Arabia (handoff README, Event Playbook), shown as chips
   * on the space page and as filters on Matches. Sample values, like everything else here.
   */
  saudiNeeds: SaudiNeeds
  /** Sample rating shown with an "example" label; never presented as real reviews. */
  sampleRating: number
  sampleReviewCount: number
  /**
   * Prepared example images, one entry per camera angle. Empty = labelled placeholder.
   * AI-generated concept images, not photos of a real place.
   */
  photos: SpaceAngle[]
  /** Angle used on Home, the Matches slider and the space page hero (default 1). */
  heroAngle?: AngleNumber
  featured?: boolean
  /** Added to the catalogue recently: shows a small "New" chip on the Explore card and the space page. */
  isNew?: boolean
  /**
   * Map point near the centre of the space's district (fictional, approximate, never a building).
   * The exact address is shared after booking.
   */
  geo: { lat: number; lng: number }
  /** Fictional drive time from KFUPM, Dhahran (the expo venue), in minutes. */
  driveMinFromKfupm?: number
  /** Fictional: free for a booking later today (the map's "Available today" chip). */
  freeToday?: boolean
  /**
   * The idle hours the owner rents out, as weekly windows (a weekday appears in one window at
   * most). Book only offers start times inside them. Missing = every day, 08:00–23:00.
   */
  bookableHours?: WeeklyWindow[]
  /** A lower hourly rate for the quiet part of the bookable hours. Hours of a booking inside `hours` cost `pricePerHour` here. */
  offPeak?: { pricePerHour: number; hours: WeeklyWindow[] }
  /** Private: nobody else is there during the booking. Shared: part of the space stays open to others. */
  privacy?: { kind: 'private' | 'shared'; note: string }
  amenityTags?: AmenityTag[]
}

export interface SaudiNeeds {
  prayerSpace: boolean
  /** Separate men's and women's areas. */
  separateAreas: boolean
  /** Can be booked as a women-only space (own entrance or family section). */
  womenOnly: boolean
  /** Open late enough for evening events. */
  eveningFriendly: boolean
  /** Noise limit or curfew, in plain words. */
  soundCurfew: string
}

/** 1 = outside, 2 = main area, 3 = secondary area, 4 = smaller room or detail. */
export type AngleNumber = 1 | 2 | 3 | 4

/**
 * One camera angle of a space.
 *   empty photo  → public/spaces/<id>/empty-<n>.jpg
 *   event preview → public/previews/<id>-<event>-<n>.jpg (same angle, set up for that event)
 * Paths are built in lib/photos.ts and stay relative (the build uses base './').
 */
export interface SpaceAngle {
  n: AngleNumber
  /** Short name of the angle, e.g. "Pool deck". */
  name: string
  /** Alt text for the empty photo. */
  alt: string
  /** Alt text of each concept preview of this angle, by event type. */
  previews: Partial<Record<EventType, string>>
}
