import { OWNER_MIN_HOURS, SPACE_TYPE_LABEL, type BookingUnit, type EventType } from '../config/business'
import { getItem } from '../data/catalogue'
import { SAMPLE_OWNER_BOOKINGS, type SampleOwnerBooking } from '../data/owner'
import { HOST_EARLIER_MONTHS, HOST_MONTH, HOST_PAYOUTS, HOST_REQUESTS, HOST_SPACE_ID, type HostPayout, type HostRequest, type HostRequestStatus } from '../data/ownerDemo'
import { getSpace, SPACES } from '../data/spaces'
import type { Space } from '../data/types'
import { getVendor, HOUSE_VENDOR_ID } from '../data/vendors'
import { DEMO_ACCOUNTS, type ConfirmedBooking, type HostState, type OwnerListing } from './journey'
import { priceBooking } from './pricing'
import type { VendorOrder } from './vendorOrders'

/** Owner-side helpers: the listed space as a priceable Space, booked days and earnings. */

/** The owner's listing as a Space, so lib/pricing.ts can price bookings at the owner's rates. */
export function listingSpace(listing: Pick<OwnerListing, 'name' | 'type' | 'city' | 'district' | 'sizeSqm' | 'capacity'>, rates: { hourly: number; daily: number }): Space {
  return {
    ...SPACES[0],
    id: 'owner-listing',
    name: listing.name || `Your ${SPACE_TYPE_LABEL[listing.type].toLowerCase()}`,
    type: listing.type,
    city: listing.city,
    district: listing.district,
    sizeSqm: listing.sizeSqm,
    capacity: listing.capacity ?? 0,
    pricePerHour: rates.hourly,
    pricePerDay: rates.daily,
    minHours: OWNER_MIN_HOURS,
    photos: [],
    featured: false,
  }
}

const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Every day a booking takes: one for an hourly booking, `quantity` for a multi-day one. */
export const bookingDays = (b: SampleOwnerBooking): string[] =>
  Array.from({ length: b.unit === 'day' ? b.quantity : 1 }, (_, k) => addDays(b.date, k))

/** Booked days of the sample bookings, by date. */
export function bookedDays(bookings: SampleOwnerBooking[] = SAMPLE_OWNER_BOOKINGS): Map<string, SampleOwnerBooking> {
  return new Map(bookings.flatMap((b) => bookingDays(b).map((d) => [d, b] as const)))
}

export interface EarningsRow {
  booking: SampleOwnerBooking
  gross: number
  commission: number
  payout: number
}

/** What each sample booking earns at the owner's rates: space price, commission, payout (no add-ons, no VAT). */
export function ownerEarnings(space: Space, bookings: SampleOwnerBooking[] = SAMPLE_OWNER_BOOKINGS) {
  const rows: EarningsRow[] = bookings.map((booking) => {
    const p = priceBooking({ space, unit: booking.unit, quantity: Math.max(booking.quantity, booking.unit === 'hour' ? space.minHours : 1), addOnIds: [] })
    return { booking, gross: p.spaceLine.amount, commission: p.commission, payout: p.ownerPayout }
  })
  const sum = (k: 'gross' | 'commission' | 'payout') => Math.round(rows.reduce((t, r) => t + r[k], 0) * 100) / 100
  return { rows, gross: sum('gross'), commission: sum('commission'), payout: sum('payout') }
}

/** One bar of the earnings chart: a month and the example payout for it. */
export interface MonthPayout {
  /** 'YYYY-MM' */
  month: string
  payout: number
  /** True for the calendar month, built from the sample bookings. */
  current: boolean
}

/**
 * Example payouts for the past months (booked hours at the owner's hourly rate, minus the
 * commission) followed by the calendar month's real total from `ownerEarnings`.
 */
export function payoutHistory(space: Space, past: { month: string; hours: number }[], currentMonth: string, currentPayout: number, commissionRate: number): MonthPayout[] {
  return [
    ...past.map((m) => ({ month: m.month, payout: Math.round(m.hours * space.pricePerHour * (1 - commissionRate)), current: false })),
    { month: currentMonth, payout: currentPayout, current: true },
  ]
}

/** What a request of `hours` pays the owner at `hourly`: value, commission and payout. */
export function requestPayout(hourly: number, hours: number, commissionRate: number) {
  const gross = hourly * Math.max(hours, OWNER_MIN_HOURS)
  const commission = Math.round(gross * commissionRate * 100) / 100
  return { gross, commission, payout: Math.round((gross - commission) * 100) / 100 }
}

// ---------------------------------------------------------------------------
// The demo host (owner UX pass): Majed's requests, calendar and earnings on his live space.
// Everything is worked out from data/ownerDemo.ts and the journey's HostState, so the Today,
// Requests, Spaces and Earnings tabs always show the same numbers.
// ---------------------------------------------------------------------------

/** Which Requests segment an item sits in. */
export type RequestBucket = 'pending' | 'upcoming' | 'past'

export interface HostRequestView extends HostRequest {
  bucket: RequestBucket
  /** Answered by the host in this visit (can be undone). */
  answeredNow: boolean
  /** True for a booking the renter demo made on this phone. */
  live: boolean
  /** 'HH:MM', or null for a day booking. */
  end: string | null
  gross: number
  commission: number
  payout: number
  /** Pending only: when the 24-hour answer window closes (ISO), else null. */
  answerBy: string | null
  /** Pending only: hours left to answer (fractional, never below 0), else null. */
  hoursLeft: number | null
}

// ---------------------------------------------------------------------------
// Answer window (WP-2): every request gets an answer within 24 hours (the app's own promise,
// "Answer within 24 hours"; Airbnb, Vrbo and Pulse use the same window). Expiry is out of scope:
// once the window passes the request just reads "Due now".
// ---------------------------------------------------------------------------

export const ANSWER_WINDOW_HOURS = 24
/** At or under this many hours left, the time-left pill turns amber. */
export const URGENT_HOURS = 6

/** When the answer window of a request sent at `sentAt` closes (ISO). */
export function answerBy(sentAt: string): string {
  return new Date(Date.parse(sentAt) + ANSWER_WINDOW_HOURS * 3_600_000).toISOString()
}

/** Hours left to answer a request sent at `sentAt` (fractional; 0 once the window has passed). */
export function hoursLeft(sentAt: string, now: number = Date.now()): number {
  return Math.max(0, (Date.parse(answerBy(sentAt)) - now) / 3_600_000)
}

/** '22 h left' (whole hours, rounded up, like a countdown), 'Less than 1 h left' or 'Due now'. */
export function timeLeftLabel(hours: number): string {
  if (hours <= 0) return 'Due now'
  if (hours < 1) return 'Less than 1 h left'
  return `${Math.ceil(hours)} h left`
}

/** What VoiceOver reads for the pill: '3 hours left to answer'. */
export function timeLeftSpoken(hours: number): string {
  if (hours <= 0) return 'Answer due now'
  if (hours < 1) return 'Less than an hour left to answer'
  const h = Math.ceil(hours)
  return `${h} hour${h === 1 ? '' : 's'} left to answer`
}

/** True when the pill should turn amber (6 hours or less). */
export const isUrgent = (hours: number) => hours <= URGENT_HOURS

/** 'Sun 6 Dec, 10:00' in Saudi time (Asia/Riyadh, UTC+3). */
export function answerByLabel(iso: string): string {
  const d = new Date(iso)
  const day = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Riyadh' }).replace(',', '')
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Riyadh' })
  return `${day}, ${time}`
}

/** The demo host's live space (Corniche View Rooftop). */
export function hostSpace(): Space {
  const s = getSpace(HOST_SPACE_ID)
  if (!s) throw new Error(`Missing ${HOST_SPACE_ID}`)
  return s
}

/** The host's current rates: his own edit, or the space's listed rates. */
export function hostRates(host: Pick<HostState, 'pricePerHour' | 'pricePerDay'>): { hourly: number; daily: number } {
  const s = hostSpace()
  return { hourly: host.pricePerHour ?? s.pricePerHour, daily: host.pricePerDay ?? s.pricePerDay }
}

/** Booking value, commission and payout of one booking on the host's space (space only, no add-ons). */
export function hostMoney(unit: BookingUnit, quantity: number) {
  const p = priceBooking({ space: hostSpace(), unit, quantity, addOnIds: [] })
  return { gross: p.spaceLine.amount, commission: p.commission, payout: p.ownerPayout }
}

/** 'HH:MM' plus a number of hours. */
export function addHours(start: string, hours: number): string {
  const m = Number(start.slice(0, 2)) * 60 + Number(start.slice(3)) + hours * 60
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

const bucketOf = (s: HostRequestStatus): RequestBucket => (s === 'pending' ? 'pending' : s === 'confirmed' ? 'upcoming' : 'past')

/** A booking the renter demo confirmed on the host's space, as the host sees it. */
function liveRequest(b: ConfirmedBooking, event: EventType | null): HostRequest | null {
  if (b.example || b.spaceId !== HOST_SPACE_ID || !b.date) return null
  return {
    id: `live-${b.reference}`,
    reference: b.reference,
    guest: { name: DEMO_ACCOUNTS.renter.name, gender: 'female' },
    track: b.track,
    company: b.company?.name,
    event: b.occasion ?? event ?? 'private-gathering',
    guests: b.guests ?? 20,
    date: b.date,
    start: b.startTime ?? '17:00',
    unit: b.unit,
    quantity: b.quantity,
    isPrivate: b.isPublic !== true,
    note: 'Booked and paid on Masa7a just now.',
    addOns: b.items.map((l) => getItem(l.itemId)?.name).filter((n): n is string => Boolean(n)),
    sent: 'Just now',
    status: 'confirmed',
  }
}

/**
 * Every request on the host's space with its current segment: the host's answers move pending
 * requests to Upcoming (approved) or Past (declined). Bookings the renter demo made are added.
 */
export function hostRequests(
  host: Pick<HostState, 'answers' | 'declineReasons'>,
  bookings: ConfirmedBooking[] = [],
  liveEvent: EventType | null = null,
  now: number = Date.now(),
): HostRequestView[] {
  const live = bookings.map((b) => liveRequest(b, liveEvent)).filter((r): r is HostRequest => r !== null)
  return [...live, ...HOST_REQUESTS].map((r) => {
    const answer = r.status === 'pending' ? host.answers[r.id] : undefined
    const status: HostRequestStatus = answer === 'approved' ? 'confirmed' : answer === 'declined' ? 'declined' : r.status
    const waiting = status === 'pending' && r.sentAt ? r.sentAt : null
    return {
      ...r,
      status,
      declineReason: answer === 'declined' ? host.declineReasons[r.id] ?? 'Not a fit this time.' : r.declineReason,
      bucket: bucketOf(status),
      answeredNow: Boolean(answer),
      live: r.id.startsWith('live-'),
      end: r.unit === 'hour' ? addHours(r.start, r.quantity) : null,
      ...hostMoney(r.unit, r.quantity),
      answerBy: waiting ? answerBy(waiting) : null,
      hoursLeft: waiting ? hoursLeft(waiting, now) : null,
    }
  })
}

/** One segment, sorted the way the host reads it: soonest first, or newest first for Past. */
export function requestsIn(all: HostRequestView[], bucket: RequestBucket): HostRequestView[] {
  const list = all.filter((r) => r.bucket === bucket)
  return list.sort((a, b) => (bucket === 'past' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date) || a.start.localeCompare(b.start)))
}

/** Days taken by approved and finished bookings, by date (for the host's calendar). */
export function hostBookedDays(all: HostRequestView[]): Map<string, HostRequestView> {
  const taken = all.filter((r) => r.status === 'confirmed' || r.status === 'completed')
  return new Map(taken.flatMap((r) => Array.from({ length: r.unit === 'day' ? r.quantity : 1 }, (_, k) => [addDaysIso(r.date, k), r] as const)))
}

const addDaysIso = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** One bar of the host's earnings chart. */
export interface HostMonth {
  /** 'YYYY-MM' */
  month: string
  /** Paid or earned from finished bookings. */
  earned: number
  /** Approved bookings still to come that month. */
  booked: number
  bookings: number
}

/** Earnings by month: earlier months, then every month with a booking on the host's space. */
export function hostMonths(all: HostRequestView[]): HostMonth[] {
  const months = new Map<string, HostMonth>()
  for (const m of HOST_EARLIER_MONTHS) {
    const earned = m.bookings.reduce<number>((t, b) => t + (b === 'day' ? hostMoney('day', 1) : hostMoney('hour', b)).payout, 0)
    months.set(m.month, { month: m.month, earned: round2(earned), booked: 0, bookings: m.bookings.length })
  }
  for (const r of all) {
    if (r.status !== 'completed' && r.status !== 'confirmed') continue
    const key = r.date.slice(0, 7)
    const m = months.get(key) ?? { month: key, earned: 0, booked: 0, bookings: 0 }
    if (r.status === 'completed') m.earned = round2(m.earned + r.payout)
    else m.booked = round2(m.booked + r.payout)
    m.bookings += 1
    months.set(key, m)
  }
  return [...months.values()].filter((m) => m.month <= HOST_MONTH).sort((a, b) => a.month.localeCompare(b.month))
}

/** One row of the per-booking payout table: what the booking was worth, Masa7a's fee, the payout. */
export interface PayoutRow {
  key: string
  /** 'YYYY-MM-DD', or null for an earlier month's booking kept only as a length. */
  date: string | null
  /** The request behind it, when there is one (opens its detail). */
  request: HostRequestView | null
  unit: BookingUnit
  quantity: number
  gross: number
  commission: number
  payout: number
  /** Earned (event over) or booked ahead (still to come). */
  status: 'earned' | 'booked'
}

/**
 * The bookings behind one bar of the earnings chart, oldest first, so the rows add up to the
 * month: gross − commission = payout on every row (no VAT line; amounts exclude VAT).
 */
export function monthPayoutRows(all: HostRequestView[], month: string): PayoutRow[] {
  const earlier = HOST_EARLIER_MONTHS.find((m) => m.month === month)
  const fromEarlier: PayoutRow[] = (earlier?.bookings ?? []).map((b, k) => {
    const unit: BookingUnit = b === 'day' ? 'day' : 'hour'
    const quantity = b === 'day' ? 1 : b
    return { key: `${month}-${k}`, date: null, request: null, unit, quantity, ...hostMoney(unit, quantity), status: 'earned' }
  })
  const fromRequests: PayoutRow[] = all
    .filter((r) => (r.status === 'completed' || r.status === 'confirmed') && r.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
    .map((r) => ({
      key: r.id, date: r.date, request: r, unit: r.unit, quantity: r.quantity,
      gross: r.gross, commission: r.commission, payout: r.payout,
      status: r.status === 'completed' ? 'earned' : 'booked',
    }))
  return [...fromEarlier, ...fromRequests]
}

/** Column totals of a payout table. */
export function payoutTotals(rows: Pick<PayoutRow, 'gross' | 'commission' | 'payout'>[]) {
  return {
    gross: round2(rows.reduce((t, r) => t + r.gross, 0)),
    commission: round2(rows.reduce((t, r) => t + r.commission, 0)),
    payout: round2(rows.reduce((t, r) => t + r.payout, 0)),
  }
}

export interface HostPayoutView extends HostPayout {
  amount: number
  requests: HostRequestView[]
}

/** Payouts with their amounts, newest first. */
export function hostPayouts(all: HostRequestView[]): HostPayoutView[] {
  return HOST_PAYOUTS.map((p) => {
    const requests = p.requestIds.map((id) => all.find((r) => r.id === id)).filter((r): r is HostRequestView => r !== undefined)
    return { ...p, requests, amount: round2(requests.reduce((t, r) => t + r.payout, 0)) }
  }).sort((a, b) => b.date.localeCompare(a.date))
}

const round2 = (n: number) => Math.round(n * 100) / 100

// ---------------------------------------------------------------------------
// Event day (WP-4): one glance at who arrives when, for the owner's next confirmed booking.
// ---------------------------------------------------------------------------

/** How many days ahead Today looks for the "Next event" card. */
export const NEXT_EVENT_DAYS = 7

/** The next confirmed booking from `today` to `today + 7 days`, or null. */
export function nextEvent(all: HostRequestView[], today: string): HostRequestView | null {
  const last = addDaysIso(today, NEXT_EVENT_DAYS)
  return requestsIn(all, 'upcoming').find((r) => r.date >= today && r.date <= last) ?? null
}

/** Add-ons Masa7a coordinates, by the (fictional) vendor who brings them and how early they come. */
const ADDON_CREW: Record<string, { vendorId: string; earlyMin: number; afterMin: number }> = {
  Furniture: { vendorId: 'majlis-hire', earlyMin: 90, afterMin: 45 },
  Lighting: { vendorId: 'sada-av', earlyMin: 60, afterMin: 30 },
  AV: { vendorId: 'sada-av', earlyMin: 60, afterMin: 30 },
  Security: { vendorId: HOUSE_VENDOR_ID, earlyMin: 30, afterMin: 15 },
  Cleaning: { vendorId: HOUSE_VENDOR_ID, earlyMin: 30, afterMin: 45 },
}

export type EventStepKind = 'arrive' | 'setup' | 'guests' | 'end' | 'packed'
export interface EventStep {
  /** 'HH:MM' */
  time: string
  kind: EventStepKind
  label: string
}

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
const fromMin = (m: number) => `${String(Math.floor((((m % 1440) + 1440) % 1440) / 60)).padStart(2, '0')}:${String(((m % 60) + 60) % 60).padStart(2, '0')}`
/** Order of steps that share a time: vendors first, the guests last. */
const KIND_ORDER: Record<EventStepKind, number> = { arrive: 0, setup: 1, guests: 2, end: 3, packed: 4 }

/**
 * The event-day timeline of one booking: every vendor arrival (vendor orders for that space and
 * date that are still going ahead, plus the add-ons Masa7a brings that no order covers yet),
 * set-up done, guests arrive, the end and the pack-down, sorted by time.
 */
export function eventDayPlan(r: HostRequestView, orders: VendorOrder[], spaceId: string = HOST_SPACE_ID): { steps: EventStep[]; vendors: string[] } {
  const start = r.start
  const end = r.end ?? '23:00'
  const visits: { name: string; arrive: string; ready: string; packed: string }[] = []
  for (const o of orders) {
    if (o.spaceId !== spaceId || o.date !== r.date || o.status === 'declined' || o.status === 'cancelled') continue
    if (o.bookingRef !== r.reference && orders.some((x) => x.bookingRef === r.reference)) continue
    visits.push({ name: getVendor(o.vendorId)?.name ?? 'A vendor', arrive: o.suggestedArrive ?? o.timeline.vendorArrive, ready: o.timeline.setupDoneBy, packed: o.timeline.packDownBy })
  }
  const covered = new Set(visits.map((v) => v.name))
  for (const addOn of r.addOns) {
    const crew = ADDON_CREW[addOn]
    const name = crew ? getVendor(crew.vendorId)?.name : undefined
    if (!crew || !name || covered.has(name)) continue
    covered.add(name)
    visits.push({ name, arrive: fromMin(toMin(start) - crew.earlyMin), ready: fromMin(toMin(start) - 15), packed: fromMin(toMin(end) + crew.afterMin) })
  }
  const steps: EventStep[] = visits.map((v) => ({ time: v.arrive, kind: 'arrive', label: `${v.name} arrives` }))
  if (visits.length) steps.push({ time: visits.map((v) => v.ready).sort().at(-1)!, kind: 'setup', label: 'Set-up done' })
  steps.push({ time: start, kind: 'guests', label: `Guests arrive · ${r.guests}` })
  steps.push({ time: end, kind: 'end', label: 'Event ends' })
  if (visits.length) steps.push({ time: visits.map((v) => v.packed).sort().at(-1)!, kind: 'packed', label: 'Packed down' })
  steps.sort((a, b) => toMin(a.time) - toMin(b.time) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind])
  return { steps, vendors: visits.map((v) => v.name) }
}
