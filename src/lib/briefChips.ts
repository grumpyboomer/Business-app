// Live brief chips for the Describe composer (agents/D-feature-ai.md §5.1 B2). Owned by the discover track.
// Turns a partly typed brief into ordered chips: Event · Guests · City · Budget · Hours (+ When),
// found or missing. Pure: no React.
import { EVENT_TYPE_LABEL } from '../config/business'
import type { EventBrief } from './journey'
import { effectiveBrief, parseBriefExtras, type BriefExtras } from './match'
import { formatSAR } from './pricing'

export type BriefChipKey = 'event' | 'guests' | 'city' | 'budget' | 'hours' | 'when'

export interface BriefChip {
  key: BriefChipKey
  /** Chip text when found, e.g. "80 guests"; null when missing (shown as a ghost chip). */
  value: string | null
  /** Name of the detail, for ghost chips ("+ Guests") and screen readers. */
  name: string
  /** Set by hand (picker sheet): it wins over whatever is typed later (effectiveBrief). */
  edited: boolean
}

const NAMES: Record<BriefChipKey, string> = {
  event: 'Event',
  guests: 'Guests',
  city: 'City',
  budget: 'Budget',
  hours: 'Hours',
  when: 'When',
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** "Thursday evening", "Thursday", "Evening", or null. */
export function whenText(extras: BriefExtras): string | null {
  const parts = [extras.weekday, extras.timeOfDay].filter(Boolean) as string[]
  return parts.length ? cap(parts.join(' ')) : null
}

/**
 * The chips under the composer, always in the order Event · Guests · City · Budget · Hours.
 * "When" (day and time of day) is added only when the sentence names one; it never shows as a ghost.
 */
export function briefChips(brief: EventBrief): BriefChip[] {
  const b = effectiveBrief(brief)
  const when = whenText(parseBriefExtras(brief.freeText))
  const chip = (key: BriefChipKey, value: string | null, edited: boolean): BriefChip => ({ key, value, name: NAMES[key], edited })
  const chips = [
    chip('event', b.eventType && EVENT_TYPE_LABEL[b.eventType], brief.eventType !== null),
    chip('guests', b.guests !== null ? `${b.guests} guests` : null, brief.guests !== null),
    chip('city', b.city, brief.city !== null),
    chip('budget', b.budgetSAR !== null ? `Up to ${formatSAR(b.budgetSAR)}` : null, brief.budgetSAR !== null),
    chip('hours', b.hours !== null ? `${b.hours} hours` : null, brief.hours !== null),
  ]
  if (when) chips.push(chip('when', when, false))
  return chips
}

/** Number of details found (the "Find my spaces" button needs at least one). */
export const foundCount = (chips: BriefChip[]) => chips.filter((c) => c.value !== null).length

/** For the polite status region: "Understood: product launch, 80 guests, Al Khobar. Missing: budget, hours." */
export function briefStatus(chips: BriefChip[]): string {
  const found = chips.filter((c) => c.value).map((c) => c.value!.toLowerCase())
  const missing = chips.filter((c) => !c.value).map((c) => c.name.toLowerCase())
  if (!found.length) return 'Nothing understood yet.'
  return `Understood: ${found.join(', ')}.${missing.length ? ` Missing: ${missing.join(', ')}.` : ''}`
}

/** One line for the thinking card: "Looking for a product launch venue for 80 guests in Al Khobar, up to SAR 4,000." */
export function briefSummary(brief: EventBrief): string {
  const b = effectiveBrief(brief)
  const event = b.eventType ? EVENT_TYPE_LABEL[b.eventType].toLowerCase() : null
  const article = event && /^[aeiou]/.test(event) ? 'an' : 'a'
  let line = event ? `Looking for ${article} ${event} venue` : 'Looking for a venue'
  if (b.guests !== null) line += ` for ${b.guests} guests`
  if (b.city) line += ` in ${b.city}`
  if (b.budgetSAR !== null) line += `, up to ${formatSAR(b.budgetSAR)}`
  if (b.hours !== null) line += `, ${b.hours} hours`
  return `${line}.`
}

/** "Strong on size and location, a little over budget." Template line on top of the Why sheet. */
export function whySentence(criteria: { key: string; met: boolean | null }[]): string {
  const words: Record<string, string> = { guests: 'size', event: 'event type', city: 'location', budget: 'budget' }
  const met = criteria.filter((c) => c.met === true).map((c) => words[c.key])
  const missed = criteria.filter((c) => c.met === false).map((c) => c.key)
  const join = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
  const miss = missed.map((k) =>
    k === 'budget' ? 'over budget' : k === 'city' ? 'in another city' : k === 'event' ? 'not listed for this event' : 'too small',
  )
  if (!met.length && !miss.length) return 'Shown because your brief has no details yet.'
  if (!miss.length) return `Strong on ${join(met)}.`
  if (!met.length) return cap(`${join(miss)}.`)
  return `Strong on ${join(met)}, but ${join(miss)}.`
}
