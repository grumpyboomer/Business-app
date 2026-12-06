import { useCallback, useMemo } from 'react'
import { useSessionState } from '../booking/useSessionState'
import type { ConfirmedBooking } from '../../lib/journey'
import { useJourney } from '../../state/JourneyContext'
import { passTimes } from './passData'

/**
 * The renter's bookings as the Bookings tab shows them: upcoming, past and cancelled.
 *
 * - Bookings made in this visit come from the journey (state.bookings).
 * - Two finished bookings are added so "Past" is never empty (PAST_BOOKINGS).
 * - Cancelling works on this device only: the reference is kept in sessionStorage under a
 *   `masa7a-renter-` key (the Reset in Demo settings should clear that prefix too).
 */

const CANCELLED_KEY = 'masa7a-renter-cancelled'
const REVIEWS_KEY = 'masa7a-renter-reviews'

/** Finished bookings shown under Past. Same shape as a confirmed booking. */
export const PAST_BOOKINGS: ConfirmedBooking[] = [
  {
    spaceId: 'khobar-office-floor',
    unit: 'hour',
    quantity: 6,
    date: '2026-11-19',
    startTime: '09:00',
    occasion: 'workshop',
    answers: {},
    choices: {},
    items: [{ itemId: 'av', qty: 1 }, { itemId: 'agenda-cards', qty: 24 }, { itemId: 'roll-up-banner', qty: 1 }],
    guestsArrive: null,
    guestsLeave: null,
    track: 'personal',
    isPublic: false,
    isTicketed: false,
    guests: 24,
    pdplConsent: true,
    nafathVerified: true,
    company: null,
    paymentMethod: 'card',
    signatoryName: '',
    signatoryTitle: '',
    waiverSignedAt: '2026-11-10T09:00:00.000Z',
    reference: 'MS7-1733',
    confirmedAt: '2026-11-10T09:00:00.000Z',
    example: true,
  },
  {
    spaceId: 'beach-villa',
    unit: 'hour',
    quantity: 5,
    date: '2026-10-29',
    startTime: '16:00',
    occasion: 'birthday-party',
    answers: {},
    choices: {},
    items: [{ itemId: 'lighting', qty: 1 }, { itemId: 'cleaning', qty: 1 }],
    guestsArrive: null,
    guestsLeave: null,
    track: 'personal',
    isPublic: false,
    isTicketed: false,
    guests: 35,
    pdplConsent: true,
    nafathVerified: true,
    company: null,
    paymentMethod: 'mada',
    signatoryName: '',
    signatoryTitle: '',
    waiverSignedAt: '2026-10-20T15:00:00.000Z',
    reference: 'MS7-1580',
    confirmedAt: '2026-10-20T15:00:00.000Z',
    example: true,
  },
]

/** Start of the booking as a timestamp (midnight if it has no time yet), or null without a date. */
export function startsAt(b: ConfirmedBooking): number | null {
  if (!b.date) return null
  return new Date(`${b.date}T${b.startTime ?? '00:00'}:00`).getTime()
}

/** True once the booking has ended. */
export function isPast(b: ConfirmedBooking, now = Date.now()): boolean {
  if (!b.date) return false
  const { end } = passTimes(b)
  return new Date(`${b.date}T${end ?? '23:59'}:00`).getTime() < now
}

/** The refund the renter would get if they cancelled now (CANCELLATION_TERMS in config/business). */
export function refundShare(b: ConfirmedBooking, now = Date.now()): 1 | 0.5 | 0 {
  const start = startsAt(b)
  if (start === null) return 1
  const hours = (start - now) / 3600000
  if (hours >= 7 * 24) return 1
  if (hours >= 48) return 0.5
  return 0
}

/** "in 13 days", "tomorrow", "today" */
export function untilLabel(b: ConfirmedBooking, now = Date.now()): string {
  const start = startsAt(b)
  if (start === null) return 'Date to be set'
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const days = Math.round((new Date(`${b.date}T00:00:00`).getTime() - today.getTime()) / 86400000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return `In ${days} days`
}

export function useRenterBookings() {
  const { state } = useJourney()
  const [cancelled, setCancelled] = useSessionState<string[]>(CANCELLED_KEY, [])
  const [reviews, setReviews] = useSessionState<Record<string, number>>(REVIEWS_KEY, { 'MS7-1580': 5 })

  const all = useMemo(() => {
    const own = state.bookings
    const seen = new Set(own.map((b) => b.reference))
    return [...own, ...PAST_BOOKINGS.filter((b) => !seen.has(b.reference))]
  }, [state.bookings])

  const groups = useMemo(() => {
    const now = Date.now()
    const isCancelled = (b: ConfirmedBooking) => cancelled.includes(b.reference)
    const byStart = (a: ConfirmedBooking, b: ConfirmedBooking) => (startsAt(a) ?? Infinity) - (startsAt(b) ?? Infinity)
    return {
      upcoming: all.filter((b) => !isCancelled(b) && !isPast(b, now)).sort(byStart),
      past: all.filter((b) => !isCancelled(b) && isPast(b, now)).sort((a, b) => byStart(b, a)),
      cancelled: all.filter(isCancelled).sort(byStart),
    }
  }, [all, cancelled])

  const find = useCallback((ref: string | undefined) => all.find((b) => b.reference === ref), [all])
  const isCancelled = useCallback((ref: string) => cancelled.includes(ref), [cancelled])
  const cancel = useCallback((ref: string) => setCancelled((c) => (c.includes(ref) ? c : [...c, ref])), [setCancelled])
  const review = useCallback((ref: string, stars: number) => setReviews((r) => ({ ...r, [ref]: stars })), [setReviews])

  return { ...groups, find, isCancelled, cancel, reviews, review }
}
