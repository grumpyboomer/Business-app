import type { BookingUnit, EventType } from '../config/business'
import type { OwnerListing } from '../lib/journey'

/**
 * EXAMPLE owner data — fictional, for the alpha prototype only. The UI labels all of it as
 * examples. Used by "Fill in an example" on /owner/list and when no listing exists yet.
 */
export const EXAMPLE_LISTING: Omit<OwnerListing, 'pricePerHour' | 'pricePerDay' | 'blockedDates'> = {
  name: 'Al Rakah warehouse',
  type: 'warehouse',
  city: 'Al Khobar',
  district: 'Al Rakah',
  sizeSqm: 420,
  capacity: 150,
  availableFor: ['product-launch', 'pop-up', 'hackathon', 'company-gathering'],
  photoCount: 0,
}

/** First month the availability calendar shows (the weeks around the expo). */
export const OWNER_CALENDAR_START = '2026-12'

export interface SampleOwnerBooking {
  /** First day, 'YYYY-MM-DD'. A multi-day booking covers the days after it too. */
  date: string
  event: EventType
  /** Kind of renter, never a real name. */
  renter: string
  unit: BookingUnit
  quantity: number
}

/** Example bookings shown on the owner's calendar and earnings. Fictional. */
export const SAMPLE_OWNER_BOOKINGS: SampleOwnerBooking[] = [
  { date: '2026-12-03', event: 'product-launch', renter: 'Marketing agency', unit: 'hour', quantity: 5 },
  { date: '2026-12-05', event: 'shoot', renter: 'Content creator', unit: 'hour', quantity: 6 },
  { date: '2026-12-10', event: 'workshop', renter: 'Training company', unit: 'day', quantity: 1 },
  { date: '2026-12-17', event: 'pop-up', renter: 'Fashion brand', unit: 'day', quantity: 2 },
  { date: '2026-12-26', event: 'corporate-offsite', renter: 'Engineering firm', unit: 'hour', quantity: 6 },
]

/** An incoming booking request on the Host tab. Fictional; the renter is a kind, never a name. */
export interface SampleRequest {
  id: string
  event: EventType
  guests: number
  /** 'YYYY-MM-DD' */
  date: string
  /** 'HH:MM', 24 h */
  start: string
  hours: number
  track: 'Personal' | 'Professional'
  renter: string
  note: string
}

/** Requests that arrive once the listing is live. The first one is announced by the Go live banner. */
export const SAMPLE_REQUESTS: SampleRequest[] = [
  { id: 'req-birthday', event: 'birthday-party', guests: 40, date: '2026-12-20', start: '16:00', hours: 4, track: 'Personal', renter: 'Personal renter, verified with Nafath', note: 'Private, no tickets. Separate women’s area wanted.' },
  { id: 'req-workshop', event: 'workshop', guests: 25, date: '2026-12-14', start: '10:00', hours: 6, track: 'Professional', renter: 'Training company, CR checked', note: 'Projector and 25 chairs as add-ons.' },
  { id: 'req-launch', event: 'product-launch', guests: 120, date: '2027-01-08', start: '18:00', hours: 5, track: 'Professional', renter: 'Marketing agency, CR checked', note: 'Public, ticketed: GEA permit steps shown to the renter.' },
]

/**
 * Example share of the week's bookings by start hour (08:00–23:00), Thu–Sat evenings peaking.
 * Illustration for the price screen only; not measured data.
 */
export const DEMAND_BY_HOUR: { hour: number; level: number }[] = [
  [8, 0.18], [9, 0.3], [10, 0.42], [11, 0.4], [12, 0.32], [13, 0.28], [14, 0.34], [15, 0.42],
  [16, 0.6], [17, 0.72], [18, 0.86], [19, 1], [20, 0.96], [21, 0.8], [22, 0.5], [23, 0.24],
].map(([hour, level]) => ({ hour, level }))

/** Sample listing photos (AI-made concept images of the example warehouse), the fallback when no camera photo is added. */
export const SAMPLE_LISTING_PHOTOS = [1, 2, 3, 4].map((n) => `./spaces/rakah-warehouse/empty-${n}.jpg`)

/** Example booked hours in the months before the calendar month (for the earnings chart). Fictional. */
export const EXAMPLE_PAST_MONTHS: { month: string; hours: number }[] = [
  { month: '2026-07', hours: 6 },
  { month: '2026-08', hours: 9 },
  { month: '2026-09', hours: 14 },
  { month: '2026-10', hours: 22 },
  { month: '2026-11', hours: 27 },
]
