import type { Gender } from '../components/Avatar'
import type { BookingUnit, City, EventType, SpaceType } from '../config/business'

/**
 * The demo host's side of the app: Majed Al-Qahtani (DEMO_ACCOUNTS.owner) and his listed space,
 * the Corniche View Rooftop (data/spaces.ts, 380 SAR an hour, 2,600 SAR a day).
 *
 * Made-up people, requests, bookings and payouts. Money is never stored here: lib/owner.ts prices
 * every booking from the space's rates, so the requests, the calendar, the earnings chart and the
 * payout history always agree. Dates sit around the BUS 200 Expo (December 2026).
 */

export const HOST_SPACE_ID = 'corniche-rooftop'

/** The month the Today and Earnings screens call "this month". */
export const HOST_MONTH = '2026-12'

/** Where payouts go. Masked, never a real account. */
export const HOST_BANK_LAST4 = '4821'

/** Listing stats for the Spaces tab (views this week, people who saved it, reply time). */
export const HOST_STATS = { viewsThisWeek: 214, viewsChange: 0.18, saves: 38, responseRate: 1, replyTime: 'about 40 min' } as const

export interface Guest {
  name: string
  gender: Gender
}

export type HostRequestStatus = 'pending' | 'confirmed' | 'completed' | 'declined'

/** One booking request on Majed's space, from the moment it arrives to after the event. */
export interface HostRequest {
  id: string
  /** Booking reference the renter sees on their pass. */
  reference: string
  guest: Guest
  /** Professional renters book for a company (CR checked). */
  track: 'personal' | 'professional'
  company?: string
  event: EventType
  guests: number
  /** 'YYYY-MM-DD' */
  date: string
  /** 'HH:MM', 24 h. A day booking starts at the space's opening hour. */
  start: string
  unit: BookingUnit
  quantity: number
  /** Private event (no tickets, not open to the public). */
  isPrivate: boolean
  /** The guest's message to the host. */
  note: string
  /** Add-ons Masa7a coordinates (furniture, lighting, AV, cleaning, security). */
  addOns: string[]
  /** When the request came in, as the app shows it. */
  sent: string
  /**
   * When the request came in (ISO). Pending requests only: the owner has 24 hours to answer
   * (lib/owner.ts answerBy / hoursLeft).
   */
  sentAt?: string
  status: HostRequestStatus
  /** Why Majed declined (declined requests only). */
  declineReason?: string
  /** The guest's rating after the event (completed bookings only). */
  rating?: number
  review?: string
}

const g = (name: string, gender: Gender): Guest => ({ name, gender })

/**
 * The demo clock for pending requests. They arrive relative to when this visit started, so the
 * 24-hour answer window reads the same on any day of the expo (Noura 22 h left, Faisal 19 h,
 * Hessa 3 h). Kept for the visit in sessionStorage, so a refresh or an Undo shows the same time left.
 */
const CLOCK_KEY = 'masa7a-owner-clock'
function demoOpenedAt(): number {
  const now = Math.floor(Date.now() / 60_000) * 60_000
  try {
    const saved = Number(sessionStorage.getItem(CLOCK_KEY))
    if (Number.isFinite(saved) && saved > 0 && saved <= now) return saved
    sessionStorage.setItem(CLOCK_KEY, String(now))
  } catch {
    // No storage (tests, private mode): the clock starts now.
  }
  return now
}
const OPENED_AT = demoOpenedAt()
/** ISO time `h` hours before the visit started. */
export const sentHoursAgo = (h: number, from = OPENED_AT) => new Date(from - h * 3_600_000).toISOString()

export const HOST_REQUESTS: HostRequest[] = [
  // --- Waiting for Majed's answer
  {
    id: 'req-noura', reference: 'MS7-3317', guest: g('Noura Al-Harbi', 'female'), track: 'personal',
    event: 'birthday-party', guests: 45, date: '2026-12-11', start: '18:00', unit: 'hour', quantity: 5, isPrivate: true,
    note: 'My sister’s 30th. We’d like the shaded corner for the women’s side and a small cake table near the lift.',
    addOns: ['Lighting', 'Furniture'], sent: '2 hours ago', sentAt: sentHoursAgo(2), status: 'pending',
  },
  {
    id: 'req-faisal', reference: 'MS7-3342', guest: g('Faisal Al-Mutairi', 'male'), track: 'professional', company: 'A Khobar tech start-up',
    event: 'product-launch', guests: 90, date: '2026-12-19', start: '16:00', unit: 'hour', quantity: 6, isPrivate: true,
    note: 'Invite-only launch for partners, no tickets. We bring our own screen; we need power along the parapet.',
    addOns: ['AV', 'Security'], sent: '5 hours ago', sentAt: sentHoursAgo(5), status: 'pending',
  },
  {
    id: 'req-hessa', reference: 'MS7-3356', guest: g('Hessa Al-Khaldi', 'female'), track: 'personal',
    event: 'family-gathering', guests: 30, date: '2026-12-26', start: '15:00', unit: 'hour', quantity: 5, isPrivate: true,
    note: 'A family afternoon with my parents and cousins. Is there a lift for my grandmother?',
    addOns: [], sent: '21 hours ago', sentAt: sentHoursAgo(21), status: 'pending',
  },
  // --- Approved, coming up
  {
    id: 'bk-reem', reference: 'MS7-3190', guest: g('Reem Al-Shehri', 'female'), track: 'personal',
    event: 'friends-gathering', guests: 25, date: '2026-12-10', start: '18:00', unit: 'hour', quantity: 5, isPrivate: true,
    note: 'Dinner with friends after the exams. We’ll keep the music low after 22:00.',
    addOns: ['Lighting', 'Furniture'], sent: '28 Nov', status: 'confirmed',
  },
  {
    id: 'bk-omar', reference: 'MS7-3204', guest: g('Omar Al-Hamdan', 'male'), track: 'professional', company: 'An engineering firm in Dammam',
    event: 'company-gathering', guests: 60, date: '2026-12-12', start: '17:00', unit: 'hour', quantity: 6, isPrivate: true,
    note: 'Year-end evening for the team. Catering arrives at 16:30 through the service lift.',
    addOns: ['Furniture', 'Cleaning'], sent: '29 Nov', status: 'confirmed',
  },
  {
    id: 'bk-sara', reference: 'MS7-2048', guest: g('Sara Al-Otaibi', 'female'), track: 'personal',
    event: 'year-end-celebration', guests: 40, date: '2026-12-17', start: '17:00', unit: 'hour', quantity: 5, isPrivate: true,
    note: 'Our team’s year-end. The printer and the coffee cart come an hour early to set up. Thank you.',
    addOns: ['Event identity', 'Saudi coffee and dates'], sent: '1 Dec', status: 'confirmed',
  },
  {
    id: 'bk-lama', reference: 'MS7-3261', guest: g('Lama Al-Tamimi', 'female'), track: 'personal',
    event: 'graduation', guests: 80, date: '2026-12-24', start: '10:00', unit: 'day', quantity: 1, isPrivate: true,
    note: 'Graduation party for our class. Family and friends, women and men in separate areas.',
    addOns: ['Furniture', 'Lighting', 'Security'], sent: '2 Dec', status: 'confirmed',
  },
  // --- Done
  {
    id: 'bk-abdullah', reference: 'MS7-3105', guest: g('Abdullah Al-Rashid', 'male'), track: 'professional', company: 'A video studio',
    event: 'shoot', guests: 8, date: '2026-12-03', start: '15:00', unit: 'hour', quantity: 5, isPrivate: true,
    note: 'Sunset shoot for a clothing brand. Small crew, no amplified sound.',
    addOns: [], sent: '24 Nov', status: 'completed', rating: 5, review: 'Golden hour on this roof is unreal. Majed met us at the lift.',
  },
  {
    id: 'bk-dana', reference: 'MS7-2987', guest: g('Dana Al-Mansour', 'female'), track: 'personal',
    event: 'birthday-party', guests: 50, date: '2026-11-27', start: '18:00', unit: 'hour', quantity: 5, isPrivate: true,
    note: 'Surprise party, please keep it quiet if my husband calls.',
    addOns: ['Lighting', 'Furniture'], sent: '15 Nov', status: 'completed', rating: 5, review: 'Spotless, calm and the view did the decorating for us.',
  },
  {
    id: 'bk-khalid', reference: 'MS7-2911', guest: g('Khalid Al-Fahad', 'male'), track: 'professional', company: 'A training company',
    event: 'company-gathering', guests: 70, date: '2026-11-21', start: '17:00', unit: 'hour', quantity: 6, isPrivate: true,
    note: 'Closing evening for a leadership course.',
    addOns: ['AV'], sent: '9 Nov', status: 'completed', rating: 4, review: 'Great space. Parking filled up fast, so tell guests to come early.',
  },
  {
    id: 'req-ahmed', reference: 'MS7-2930', guest: g('Ahmed Al-Zahrani', 'male'), track: 'personal',
    event: 'engagement', guests: 200, date: '2026-11-20', start: '18:00', unit: 'hour', quantity: 5, isPrivate: true,
    note: 'Engagement party for about 200 guests.',
    addOns: [], sent: '10 Nov', status: 'declined', declineReason: 'More guests than the space holds (120).',
  },
  {
    id: 'bk-yousef', reference: 'MS7-2840', guest: g('Yousef Al-Naim', 'male'), track: 'personal',
    event: 'sunset-dinner', guests: 20, date: '2026-11-13', start: '17:00', unit: 'hour', quantity: 5, isPrivate: true,
    note: 'Dinner for my parents’ anniversary.',
    addOns: ['Furniture'], sent: '3 Nov', status: 'completed', rating: 5, review: 'My parents loved it. Thank you, Majed.',
  },
  {
    id: 'bk-mona', reference: 'MS7-2795', guest: g('Mona Al-Kaabi', 'female'), track: 'personal',
    event: 'friends-gathering', guests: 30, date: '2026-11-06', start: '18:00', unit: 'hour', quantity: 5, isPrivate: true,
    note: 'Girls’ night with a henna artist.',
    addOns: [], sent: '28 Oct', status: 'completed', rating: 5, review: 'Beautiful at night and very private.',
  },
]

/** A payout the payment partner sent (or will send) to Majed's bank account. */
export interface HostPayout {
  /** 'YYYY-MM-DD' the money is sent. */
  date: string
  /** The completed bookings it pays for. */
  requestIds: string[]
  status: 'paid' | 'scheduled'
}

/** Payouts go out two working days after each event. The last one is still on its way. */
export const HOST_PAYOUTS: HostPayout[] = [
  { date: '2026-12-07', requestIds: ['bk-abdullah'], status: 'scheduled' },
  { date: '2026-12-01', requestIds: ['bk-dana'], status: 'paid' },
  { date: '2026-11-24', requestIds: ['bk-khalid'], status: 'paid' },
  { date: '2026-11-16', requestIds: ['bk-yousef'], status: 'paid' },
  { date: '2026-11-09', requestIds: ['bk-mona'], status: 'paid' },
]

/**
 * Earlier months on Masa7a, for the earnings chart: each booking's length, in the same units as a
 * request (hours, or 'day'). Priced like any other booking by lib/owner.ts.
 */
export const HOST_EARLIER_MONTHS: { month: string; bookings: (number | 'day')[] }[] = [
  { month: '2026-07', bookings: [5] },
  { month: '2026-08', bookings: [5, 5] },
  { month: '2026-09', bookings: [5, 6] },
  { month: '2026-10', bookings: [5, 5, 6] },
]

/** "Autofill" on the Add a space flow: Majed's second space, a warehouse he wants to list. */
export const NEW_SPACE_AUTOFILL: {
  name: string
  type: SpaceType
  city: City
  district: string
  sizeSqm: number
  capacity: number
  availableFor: EventType[]
  photoCount: number
} = {
  name: 'Thuqbah Storage Hall',
  type: 'warehouse',
  city: 'Al Khobar',
  district: 'Al Thuqbah',
  sizeSqm: 420,
  capacity: 150,
  availableFor: ['product-launch', 'pop-up', 'hackathon', 'company-gathering'],
  photoCount: 0,
}
