import { createEvent } from 'ics'
import { ADDON_HOURS_PER_DAY, SAMPLE_COORDINATOR } from '../../config/business'
import type { Space } from '../../data/types'
import { endTimeOf, hoursPerDay } from '../../lib/checkout'
import type { ConfirmedBooking } from '../../lib/journey'

/** Seconds a live pass code lasts before it redraws (Ticketmaster-style). */
export const LIVE_CODE_SECONDS = 15

export function passTimes(b: ConfirmedBooking): { start: string | null; end: string | null; hours: number } {
  const hours = hoursPerDay(b.unit, b.quantity, ADDON_HOURS_PER_DAY)
  return { start: b.startTime, end: b.startTime ? endTimeOf(b.startTime, hours) : null, hours }
}

/** "SAT 14 JAN" */
export const passDate = (date: string | null) =>
  date ? new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase() : 'DATE TBC'

/** The current 15 s window (changes the code). */
export const liveWindow = (now = Date.now()) => Math.floor(now / (LIVE_CODE_SECONDS * 1000))

/**
 * Honest, scannable payload: a judge scanning it with their own phone reads the demo text,
 * ending in NOT VALID FOR ENTRY. The live counter changes every 15 s.
 */
export function qrPayload(b: ConfirmedBooking, space: Space, window: number): string {
  const { start, end } = passTimes(b)
  return [
    'MASA7A PREVIEW PASS',
    b.reference,
    space.name,
    `${b.date ?? 'date TBC'} ${start ?? ''}${end ? `-${end}` : ''}`.trim(),
    `${b.guests ?? '?'} guests`,
    `live ${String(window % 100000).padStart(5, '0')}`,
    'NOT VALID FOR ENTRY',
  ].join(' | ')
}

/** The calendar entry as .ics text (ics package), or null if the booking has no date or time. */
export function buildIcs(b: ConfirmedBooking, space: Space): string | null {
  const { start, hours } = passTimes(b)
  if (!b.date || !start) return null
  const [y, m, d] = b.date.split('-').map(Number)
  const [hh, mm] = start.split(':').map(Number)
  const { error, value } = createEvent({
    productId: 'masa7a/demo',
    uid: `${b.reference}@masa7a.demo`,
    title: `${space.name} · Masa7a booking`,
    description: `Masa7a booking ${b.reference}. The exact address and entry code appear 24 hours before. Help: ${SAMPLE_COORDINATOR.name}.`,
    location: `${space.district}, ${space.city} (exact address 24 h before)`,
    start: [y, m, d, hh, mm],
    startInputType: 'local',
    startOutputType: 'local',
    duration: { hours: b.unit === 'day' ? hours * 1 : hours },
    status: 'CONFIRMED',
  })
  return error || !value ? null : value
}

export type ShareOutcome = 'shared' | 'cancelled' | 'unavailable'

async function share(data: ShareData): Promise<ShareOutcome> {
  if (typeof navigator === 'undefined' || !navigator.share) return 'unavailable'
  try {
    await navigator.share(data)
    return 'shared'
  } catch (err) {
    return (err as DOMException)?.name === 'AbortError' ? 'cancelled' : 'unavailable'
  }
}

/** Offers the .ics through the share sheet (downloads are unreliable in Home Screen apps). */
export async function shareCalendar(b: ConfirmedBooking, space: Space): Promise<ShareOutcome> {
  const ics = buildIcs(b, space)
  if (!ics) return 'unavailable'
  const file = new File([ics], `masa7a-${b.reference}.ics`, { type: 'text/calendar' })
  if (navigator.canShare?.({ files: [file] })) return share({ files: [file], title: `${space.name} · Masa7a` })
  return 'unavailable'
}

export function sharePass(b: ConfirmedBooking, space: Space): Promise<ShareOutcome> {
  const { start, end } = passTimes(b)
  return share({
    title: `${space.name} · Masa7a`,
    text: `Masa7a booking ${b.reference}: ${space.name}, ${space.district}, ${space.city} · ${passDate(b.date)} ${start ?? ''}${end ? `–${end}` : ''}.`,
  })
}
