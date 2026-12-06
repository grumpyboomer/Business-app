import { CANCELLATION_TERMS, DEPOSIT_RELEASE_DAYS, type RenterTrack } from '../config/business'
import { getSpace } from '../data/spaces'
import { LATEST_END, OPEN_FROM, bookableWindowOn, fromMinutes, toMinutes } from './hours'
import { formatSAR } from './pricing'

export { LATEST_END, OPEN_FROM, fromMinutes, toMinutes } from './hours'

/**
 * Pure checkout helpers for Sprint 3:
 * house rules checklist, mocked SAMA payment methods, waiver clauses, and demo OTP verification.
 */

export interface HouseRule {
  id: string
  title: string
  detail: string
}

export function getHouseRules(capacity: number): HouseRule[] {
  return [
    {
      id: 'no-overnight',
      title: 'No overnight stays',
      detail: 'Daytime and evening bookings only. All guests and crew must leave by the booked end time.',
    },
    {
      id: 'noise-curfew',
      title: 'Respect noise limits and local curfew',
      detail: 'Keep music and sound within neighbourhood limits and switch amplified sound off by 11:00 PM.',
    },
    {
      id: 'guest-capacity',
      title: 'Stay within the guest capacity limit',
      detail: `Maximum ${capacity} guests on site at any time, keeping fire exits clear. No open flames or fireworks indoors.`,
    },
    {
      id: 'leave-tidy',
      title: 'Leave the space clean and as found',
      detail: 'Bag waste, clear event equipment on time, and leave the space in its check-in condition.',
    },
  ]
}

export function allHouseRulesTicked(ticked: Record<string, boolean>, rules: readonly HouseRule[]): boolean {
  return rules.every((rule) => Boolean(ticked[rule.id]))
}

/**
 * Payment methods offered at checkout (all simulated in the demo; in production a SAMA-licensed
 * payment partner runs the real sheet). The demo never uses Apple Pay wording or marks.
 */
export const PAYMENT_METHOD_IDS = ['mada', 'card', 'tabby', 'tamara', 'bank-transfer'] as const
export type PaymentMethodId = (typeof PAYMENT_METHOD_IDS)[number]

export interface PaymentMethod {
  id: PaymentMethodId
  label: string
  subtitle: string
  tracks: readonly RenterTrack[]
}

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  {
    id: 'mada',
    label: 'mada',
    subtitle: 'mada •• 4821 (demo card) via SAMA-licensed payment partner',
    tracks: ['personal', 'professional'],
  },
  {
    id: 'card',
    label: 'Credit or debit card',
    subtitle: 'Visa or Mastercard via a licensed payment partner',
    tracks: ['personal', 'professional'],
  },
  {
    id: 'tabby',
    label: 'Tabby · 4 payments',
    subtitle: 'Split in 4, no interest, via a licensed partner',
    tracks: ['personal'],
  },
  {
    id: 'tamara',
    label: 'Tamara · 3 payments',
    subtitle: 'Split in 3, no interest, via a licensed partner',
    tracks: ['personal'],
  },
  {
    id: 'bank-transfer',
    label: 'Bank transfer / invoice',
    subtitle: 'Invoice for the service fee, or SADAD transfer for companies',
    tracks: ['professional'],
  },
] as const

export function paymentMethodsForTrack(track: RenterTrack): PaymentMethod[] {
  return PAYMENT_METHODS.filter((method) => method.tracks.includes(track))
}

export function paymentMethodLabel(id: PaymentMethodId): string {
  return PAYMENT_METHODS.find((method) => method.id === id)?.label ?? 'mada'
}

export const DEMO_OTP_CODE = '4821'

export interface WaiverClause {
  id: string
  title: string
  summary: string
}

export function getWaiverClauses(
  track: RenterTrack,
  isPublicOrTicketed: boolean,
  depositSAR: number,
): WaiverClause[] {
  const isPro = track === 'professional'
  return [
    {
      id: 'no-overnight',
      title: 'No overnight stays',
      summary:
        'Bookings cover daytime and evening hours only. Overnight stays and sleeping on site are not permitted under this agreement.',
    },
    {
      id: 'deposit-damage',
      title: 'Deposit hold and damage terms',
      summary: isPro
        ? `A refundable security deposit hold of ${formatSAR(depositSAR)} (hold, not a charge) is released within ${DEPOSIT_RELEASE_DAYS} days after clean check-out photos. Damage beyond normal wear is covered from the deposit first, then company insurance, then the booking company.`
        : `A refundable security deposit hold of ${formatSAR(depositSAR)} (hold, not a charge) is released within ${DEPOSIT_RELEASE_DAYS} days after clean check-out photos. Damage beyond normal wear is paid from the deposit hold first, then by the renter.`,
    },
    {
      id: 'cancellation',
      title: 'Cancellation and refund terms',
      summary: `${CANCELLATION_TERMS.join('. ')}.`,
    },
    {
      id: 'permit-responsibility',
      title: 'Permit responsibility',
      summary: isPro
        ? isPublicOrTicketed
          ? 'The organiser and booking company are responsible for obtaining any required GEA permit; authorities decide on approvals. Masa7a provides permit guidance only and never guarantees permits. If a required permit does not clear before the deadline, the venue space fee is refunded.'
          : 'The organiser and booking company are responsible for complying with applicable regulations and permits; authorities decide on approvals. Masa7a provides permit guidance only and never guarantees permits.'
        : 'This gathering must remain private, non-ticketed, and within 150 guests. Masa7a provides permit guidance only and never guarantees permits.',
    },
  ]
}

export function allWaiverClausesTicked(ticked: Record<string, boolean>, clauses: readonly WaiverClause[]): boolean {
  return clauses.every((clause) => Boolean(ticked[clause.id]))
}

export function verifyDemoOtp(code: string): boolean {
  return code.trim() === DEMO_OTP_CODE
}

// ---------------------------------------------------------------------------
// Dates and start times (Plan sheet). Pure and deterministic, so the demo is repeatable.
// ---------------------------------------------------------------------------

/** Opening window (OPEN_FROM, LATEST_END) and the time helpers live in lib/hours.ts with each space's own hours. */
export const SLOT_STEP_MINUTES = 30
/** Days shown in the Plan sheet's date strip. */
export const DATE_STRIP_DAYS = 14
/** A slot the demo shows as free but that "was just booked" when you press Continue (edge state). */
export const JUST_TAKEN_SLOT = '19:30'

/** 'YYYY-MM-DD' of a local date (not UTC, so late-evening demos in UTC+3 stay on the right day). */
export function localISODate(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** `count` consecutive dates starting at `from`. */
export const dateStrip = (from: string, count = DATE_STRIP_DAYS) => Array.from({ length: count }, (_, i) => addDays(from, i))

/** Hours the space is used on each booked day: the hours asked for, or the full-day window. */
export const hoursPerDay = (unit: 'hour' | 'day', quantity: number, fullDayHours: number) =>
  unit === 'hour' ? quantity : fullDayHours

/** End time of a booking that starts at `start`, e.g. '16:00' + 4 h → '20:00'. */
export const endTimeOf = (start: string, hours: number) => fromMinutes(toMinutes(start) + Math.round(hours * 60))

/** Every possible start time for a booking of `hours` inside a window (default: the opening window, no overnight stays). */
export function startTimes(hours: number, from = OPEN_FROM, to = LATEST_END): string[] {
  const out: string[] = []
  for (let m = toMinutes(from); m + hours * 60 <= toMinutes(to); m += SLOT_STEP_MINUTES) out.push(fromMinutes(m))
  return out
}

/** Small stable hash, so "booked" days and slots look random but never change between visits. */
function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Sample availability: about one day in nine is fully booked. */
/** Days the demo chat says are free (Yousef: "26 Dec is free"), so Request to book from the chat lands on an open day. */
const CHAT_DEMO_OPEN_DAYS = new Set(['beach-villa|2026-12-26'])
export const isDayBooked = (spaceId: string, date: string) => !CHAT_DEMO_OPEN_DAYS.has(`${spaceId}|${date}`) && hash(`${spaceId}|${date}`) % 9 === 4

/** Sample availability: about one slot in five is taken. The demo slots (16:00, JUST_TAKEN_SLOT) stay open. */
export function isSlotTaken(spaceId: string, date: string, time: string): boolean {
  if (time === '16:00' || time === JUST_TAKEN_SLOT) return false
  return hash(`${spaceId}|${date}|${time}`) % 5 === 2
}

/** True when the space doesn't rent out any hours on that weekday (IDEAS feature 1). */
export function isDayClosed(spaceId: string, date: string): boolean {
  const space = getSpace(spaceId)
  return Boolean(space && !bookableWindowOn(space, date))
}

/** Free start times for a space on a date, for a booking of `hours`: only inside the space's bookable hours. */
export function freeStartTimes(spaceId: string, date: string, hours: number, alsoTaken: readonly string[] = []): string[] {
  if (isDayBooked(spaceId, date)) return []
  const space = getSpace(spaceId)
  const w = space ? bookableWindowOn(space, date) : { from: OPEN_FROM, to: LATEST_END }
  if (!w) return []
  return startTimes(hours, w.from, w.to).filter((t) => !isSlotTaken(spaceId, date, t) && !alsoTaken.includes(t))
}

/** The `count` free times closest to `time` (for "here are 3 nearby"). */
export function nearbyTimes(free: readonly string[], time: string, count = 3): string[] {
  const t = toMinutes(time)
  return [...free]
    .filter((f) => f !== time)
    .sort((a, b) => Math.abs(toMinutes(a) - t) - Math.abs(toMinutes(b) - t) || toMinutes(a) - toMinutes(b))
    .slice(0, count)
    .sort((a, b) => toMinutes(a) - toMinutes(b))
}

/** "Sat 14 Jan" */
export const shortDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
