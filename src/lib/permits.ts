import { GEA_PERMIT_WORKING_DAYS, SMALL_EVENT_MAX_GUESTS, WEEKEND_DAYS } from '../config/business'
import type { Space } from '../data/types'

/**
 * Likely permit steps for an event in a space. A plain checklist, never final advice:
 * every list is shown with PERMIT_DISCLAIMER, and the Masa7a team confirms permits.
 *
 * Source: docs/handoff/archive/Deliverable2_Explanation.txt (permits paragraph) and docs/handoff/masa7a/05_Research/masa7a-legal-check.html: public and ticketed
 * events need General Entertainment Authority permits; safety plans go through the Ministry of
 * Interior; venues through the municipality; small indoor events ~2–3 weeks, larger 4–6+ weeks.
 */
export const PERMIT_DISCLAIMER =
  'Likely steps only, not final advice. The Masa7a team confirms the permits for your event.'

export function likelyPermitSteps(space: Space, guests: number | null): string[] {
  const large = (guests ?? 0) > SMALL_EVENT_MAX_GUESTS
  const timing = large
    ? 'Larger events usually take 4–6 weeks or more to clear'
    : space.indoor
      ? 'Small indoor events usually take 2–3 weeks to clear'
      : 'The team confirms timing for open-air events (small indoor events take about 2–3 weeks)'
  return [
    `Event permit from the General Entertainment Authority if the event is public or ticketed (about ${GEA_PERMIT_WORKING_DAYS} working days; a registered organiser applies)`,
    guests ? `Safety plan for ${guests} guests, approved through the Ministry of Interior` : 'Safety plan for your guest count, approved through the Ministry of Interior',
    space.licences.municipal && space.licences.civilDefense
      ? 'Municipal licence and Civil Defense approval for the venue (verified for this space)'
      : 'Municipal licence and Civil Defense approval for the venue (the team is still checking this space)',
    timing,
  ]
}

// ---------------------------------------------------------------------------
// GEA lead time for public events (legal check: about 30 working days; block dates that are too soon)
// ---------------------------------------------------------------------------

const toDate = (d: string) => new Date(`${d}T00:00:00Z`)
const iso = (d: Date) => d.toISOString().slice(0, 10)

/** The date `days` working days after `from` (Sunday to Thursday; Friday and Saturday are the weekend). */
export function addWorkingDays(from: string, days: number): string {
  const d = toDate(from)
  let left = days
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1)
    if (!WEEKEND_DAYS.includes(d.getUTCDay())) left -= 1
  }
  return iso(d)
}

/** Earliest date a public event booked today could happen, leaving time for the GEA permit. */
export const earliestPublicEventDate = (today: string) => addWorkingDays(today, GEA_PERMIT_WORKING_DAYS)

/** True when a public event on `date` leaves too little time for the GEA permit. */
export const tooSoonForPermit = (date: string, today: string) => date < earliestPublicEventDate(today)
