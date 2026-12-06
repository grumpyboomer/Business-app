import { EVENT_TYPE_LABEL, type City, type EventType } from '../config/business'
import { spaceSuitsEvent } from '../config/occasions'
import { SPACES } from '../data/spaces'
import type { Space } from '../data/types'
import type { EventBrief } from './journey'
import { isLicensed } from './licences'
import { dayRateIsCheaper, formatSAR, priceBooking } from './pricing'

/**
 * Venue matching (AI feature, alpha version): a transparent rule-based scorer over the
 * sample spaces. No LLM. Matches are always worked out from the brief, never stored.
 */

// ---------------------------------------------------------------------------
// Reading a one-sentence brief ("Rather type it in one sentence?")
// ---------------------------------------------------------------------------

export type ParsedBrief = Pick<EventBrief, 'eventType' | 'guests' | 'city' | 'budgetSAR' | 'hours'>

const CITY_WORDS: [RegExp, City][] = [
  [/\b(?:al[\s-]?)?khobar\b|الخبر/i, 'Al Khobar'],
  [/\bdammam\b|الدمام/i, 'Dammam'],
  [/\bdhahran\b|الظهران/i, 'Dhahran'],
]

/** Checked in order: the first keyword found decides the event type. */
const EVENT_WORDS: [RegExp, EventType][] = [
  [/(?:year[\s-]?end|end[\s-]of[\s-]year)/i, 'year-end-celebration'],
  [/(?:movie|cinema|film)[\s-]?night/i, 'team-movie-night'],
  [/podcast/i, 'podcast'],
  [/\bpop[\s-]?up\b/i, 'pop-up'],
  [/\b(?:launch|reveal|unveiling)\b/i, 'product-launch'],
  [/\b(?:activation|brand event)\b/i, 'brand-activation'],
  [/\b(?:conference|summit|forum|seminar|symposium)\b/i, 'conference'],
  [/\bpool[\s-]?party\b/i, 'pool-party'],
  [/\bbirthday\b/i, 'birthday-party'],
  [/\b(?:engagement|malka|milka|milcha)\b/i, 'engagement'],
  [/\b(?:new[\s-]?baby|baby|newborn|aqiqah?|aqeeqah)\b/i, 'new-baby'],
  [/\b(?:eid|ramadan|iftar|suhoor|ghabga)\b/i, 'eid-gathering'],
  [/\b(?:hackathon|hack day|game jam)\b/i, 'hackathon'],
  [/\b(?:caf[eé]|coffee shop|quiet hours?)/i, 'cafe-quiet-hours'],
  [/\b(?:company|staff|employee|team)\s+(?:gathering|dinner|party|night|day)\b/i, 'company-gathering'],
  [/\bgraduation\b/i, 'graduation'],
  [/\bsunset\b/i, 'sunset-dinner'],
  [/\b(?:retreat|team[\s-]?building|team day)\b/i, 'team-retreat'],
  [/\bmeeting\b/i, 'business-meeting'],
  [/\b(?:shoot|photo|photoshoot|video|filming|film)\b/i, 'shoot'],
  [/\b(?:workshop|class|course|training|masterclass)\b/i, 'workshop'],
  [/\b(?:exhibition|expo|gallery|art show|showcase)\b/i, 'exhibition'],
  [/\b(?:offsite|off-site|corporate)\b/i, 'corporate-offsite'],
  [/\bfamily\b/i, 'family-gathering'],
  [/\b(?:friends|get[\s-]?together)\b/i, 'friends-gathering'],
  [/\b(?:wedding|party|gathering|dinner|reunion)\b/i, 'private-gathering'],
]

const num = (s: string) => Number(s.replace(/,/g, ''))

/**
 * Arabic-Indic (٠-٩) and Persian (۰-۹) digits to ASCII, and the Arabic thousands separator to a
 * comma, so "٨٠ ضيف" reads as 80 guests.
 */
export function normalizeDigits(text: string): string {
  return text
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\u066C/g, ',')
}

/** Pulls event type, guests, city, budget (SAR) and hours out of free text, English or Arabic city names and digits. */
export function parseBrief(raw: string): ParsedBrief {
  const text = normalizeDigits(raw)
  const guests =
    text.match(/(\d{1,4})\s*(?:guests?|people|persons?|pax|attendees|visitors|ضيف|شخص)/i) ??
    // "Birthday for 40 in Dammam": a bare number after "for" that is not hours or money.
    text.match(/\bfor\s+(?:about\s+|around\s+)?(\d{1,4})(?![\d,]|\s*(?:hours?|hrs?|sar\b|riyals?|sr\b|ريال|ساعات|ساعة))/i)
  const budget =
    text.match(/(\d[\d,]*)\s*(?:(?:sar|riyals?|sr)\b|ريال)/i) ??text.match(/(?:sar|budget(?:\s+of)?)\s*(\d[\d,]*)/i)
  const hours = text.match(/(\d{1,2})\s*(?:hours?|hrs?|ساعات|ساعة)/i)
  return {
    eventType: EVENT_WORDS.find(([re]) => re.test(text))?.[1] ?? null,
    guests: guests ? num(guests[1]) : null,
    city: CITY_WORDS.find(([re]) => re.test(text))?.[1] ?? null,
    budgetSAR: budget ? num(budget[1]) : null,
    hours: hours ? num(hours[1]) : null,
  }
}

/** The brief the matcher uses: fields the renter chose win; free text fills the gaps. */
export function effectiveBrief(brief: EventBrief): ParsedBrief & Pick<EventBrief, 'date'> {
  const parsed = parseBrief(brief.freeText)
  return {
    eventType: brief.eventType ?? parsed.eventType,
    guests: brief.guests ?? parsed.guests,
    city: brief.city ?? parsed.city,
    budgetSAR: brief.budgetSAR ?? parsed.budgetSAR,
    hours: brief.hours ?? parsed.hours,
    date: brief.date,
  }
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

export interface Match {
  space: Space
  score: number
  /** How the "for your event" price is worked out. */
  unit: 'hour' | 'day'
  quantity: number
  /** Renter total incl. the service fee, from lib/pricing.ts. */
  total: number
  withinBudget: boolean | null
  /** Match score shown with the AI tag: points scored out of the points the brief makes possible. Null for an empty brief. */
  matchPercent: number | null
  /** "Why it fits": guests, a highlight, location, price. */
  reasons: string[]
  /**
   * The four checks the match ring shows, always in this order: guests, event, city, budget.
   * `met` is null when the brief did not ask about it (the ring shows that segment as not asked).
   */
  criteria: Criterion[]
  /** Extra "Why" lines that are not one of the four checks (e.g. air-conditioned in a hot month). */
  extras: string[]
}

export type CriterionKey = 'guests' | 'event' | 'city' | 'budget'
export const CRITERIA: readonly CriterionKey[] = ['guests', 'event', 'city', 'budget']

export interface Criterion {
  key: CriterionKey
  /** null = the brief did not say, so it is neither met nor missed. */
  met: boolean | null
  /** Short line for the "Why this space" sheet, e.g. "Fits 80 guests (up to 150)". */
  label: string
  detail?: string
}

/** "Fits 3 of 4": checks met out of the checks the brief asked about. */
export function fitCount(m: Pick<Match, 'criteria'>): { met: number; asked: number } {
  const asked = m.criteria.filter((c) => c.met !== null)
  return { met: asked.filter((c) => c.met).length, asked: asked.length }
}

export const MAX_MATCHES = 5
/** Matches scoring more than this far below the best one are not worth showing. */
export const MAX_SCORE_GAP = 4
/** A space more than this many times the guest count feels empty. */
const ROOMY_FACTOR = 3
/** Months (1-12) when indoor, air-conditioned spaces get a bonus. */
const HOT_MONTHS = [5, 6, 7, 8, 9]

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
/** "product launch" → "product launches", "birthday party" → "birthday parties". */
export const pluralLabel = (label: string) =>
  /(?:ch|sh|x)$/.test(label) ? `${label}es` : /[^aeiou]y$/.test(label) ? `${label.slice(0, -1)}ies` : /s$/.test(label) ? label : `${label}s`

function scoreSpace(space: Space, b: ReturnType<typeof effectiveBrief>): Match | null {
  if (b.guests !== null && b.guests > space.capacity) return null

  // Price for the event: the brief's hours (at least the minimum), or a day if that's cheaper.
  const hours = Math.max(space.minHours, Math.ceil(b.hours ?? 0))
  const byDay = dayRateIsCheaper(space, hours)
  const unit = byDay ? 'day' : 'hour'
  const quantity = byDay ? 1 : hours
  const total = priceBooking({ space, unit, quantity, addOnIds: [] }).total
  const withinBudget = b.budgetSAR === null ? null : total <= b.budgetSAR
  const roomy = b.guests !== null && space.capacity > b.guests * ROOMY_FACTOR
  const month = b.date ? Number(b.date.slice(5, 7)) : null

  let score = 0
  if (b.guests !== null) score += roomy ? 2 : 3
  if (b.eventType && spaceSuitsEvent(space.bestFor, b.eventType)) score += 3
  if (b.city && space.city === b.city) score += 2
  if (withinBudget === true) score += 2
  if (withinBudget === false) score -= 2
  const hotMonth = month !== null && HOT_MONTHS.includes(month)
  if (hotMonth && space.indoor && space.airConditioned) score += 1
  const possible = (b.guests !== null ? 3 : 0) + (b.eventType ? 3 : 0) + (b.city ? 2 : 0) + (b.budgetSAR !== null ? 2 : 0) + (hotMonth ? 1 : 0)
  const matchPercent = possible === 0 ? null : Math.max(0, Math.min(100, Math.round((score / possible) * 100)))

  const duration = byDay ? 'a full day' : plural(hours, 'hour')
  const reasons = [
    b.guests === null
      ? `Up to ${space.capacity} guests`
      : `Fits ${b.guests} guests${roomy ? '' : ' with room to move'} (up to ${space.capacity})`,
    space.highlights[0],
    b.city && space.city !== b.city ? `In ${space.city}, not ${b.city.replace('Al ', '')}` : `In ${space.district}, ${space.city}`,
    withinBudget === null
      ? `${formatSAR(total)} for ${duration} incl. service fee`
      : withinBudget
        ? `Within budget: ${formatSAR(total)} for ${duration} incl. service fee`
        : `Over budget by ${formatSAR(total - b.budgetSAR!)}`,
  ]

  const eventLabel = b.eventType ? EVENT_TYPE_LABEL[b.eventType].toLowerCase() : null
  const suits = b.eventType !== null && spaceSuitsEvent(space.bestFor, b.eventType)
  const bestFor = space.bestFor.slice(0, 2).map((e) => EVENT_TYPE_LABEL[e].toLowerCase()).join(' and ')
  const criteria: Criterion[] = [
    {
      key: 'guests',
      met: b.guests === null ? null : true,
      label: b.guests === null ? `Holds up to ${space.capacity} guests` : `Fits ${b.guests} guests (up to ${space.capacity})`,
      detail: roomy ? 'Roomy for this group, so it may feel empty' : undefined,
    },
    {
      key: 'event',
      met: eventLabel === null ? null : suits,
      label: eventLabel === null ? `Good for ${bestFor}` : suits ? `Good for ${pluralLabel(eventLabel)}` : `Not listed for ${pluralLabel(eventLabel)}`,
      detail: eventLabel !== null && !suits ? `Best for ${bestFor}` : undefined,
    },
    {
      key: 'city',
      met: b.city === null ? null : space.city === b.city,
      label: b.city && space.city !== b.city ? `In ${space.city}, not ${b.city}` : `In ${space.district}, ${space.city}`,
    },
    {
      key: 'budget',
      met: withinBudget,
      label:
        withinBudget === null
          ? `${formatSAR(total)} for ${duration}`
          : withinBudget
            ? `Within ${formatSAR(b.budgetSAR!)}`
            : `Over budget by ${formatSAR(total - b.budgetSAR!)}`,
      detail: `${formatSAR(total)} for ${duration} incl. service fee`,
    },
  ]
  const extras = hotMonth && space.indoor && space.airConditioned ? ['Indoor and air-conditioned, useful in the hot months'] : []

  return { space, score, unit, quantity, total, withinBudget, matchPercent, reasons, criteria, extras }
}

/**
 * Best spaces for a brief, best first (up to MAX_MATCHES). Only licensed spaces are matched
 * (municipal licence + Civil Defense, legal check). Spaces too small for the guests are left out,
 * and so are weak matches more than MAX_SCORE_GAP points behind the best one.
 * Ties go to featured spaces, then the roomier space, then the lower price.
 */
export function matchSpaces(brief: EventBrief, spaces: Space[] = SPACES): Match[] {
  const b = effectiveBrief(brief)
  const ranked = spaces
    .filter(isLicensed)
    .map((s) => scoreSpace(s, b))
    .filter((m): m is Match => m !== null)
    .sort(
      (x, y) =>
        y.score - x.score ||
        Number(!!y.space.featured) - Number(!!x.space.featured) ||
        y.space.capacity - x.space.capacity ||
        x.total - y.total,
    )
  const best = ranked[0]?.score ?? 0
  return ranked.filter((m) => m.score >= best - MAX_SCORE_GAP).slice(0, MAX_MATCHES)
}

/**
 * The four checks for one space, for the map's mini rings. Unlike matchSpaces it never leaves a
 * space out: a space too small for the guests shows the guests check as not met.
 */
export function criteriaFor(space: Space, brief: EventBrief): Criterion[] {
  const b = effectiveBrief(brief)
  const m = scoreSpace(space, b)
  if (m) return m.criteria
  const rest = scoreSpace(space, { ...b, guests: null })!.criteria.filter((c) => c.key !== 'guests')
  return [{ key: 'guests', met: false, label: `Holds up to ${space.capacity}, not ${b.guests}` }, ...rest]
}

// ---------------------------------------------------------------------------
// Saudi event needs (handoff README / Event Playbook): filters on Matches
// ---------------------------------------------------------------------------

export type NeedFilter = 'prayerSpace' | 'separateAreas' | 'womenOnly' | 'eveningFriendly' | 'parking'

/** Parking spots a space needs for the "Parking" filter. */
export const PARKING_FILTER_MIN = 10

export const NEED_FILTERS: [NeedFilter, string][] = [
  ['prayerSpace', 'Prayer space'],
  ['separateAreas', "Separate men's and women's areas"],
  ['womenOnly', 'Women-only option'],
  ['eveningFriendly', 'Evening events'],
  ['parking', `Parking for ${PARKING_FILTER_MIN}+ cars`],
]

/** True when the space has every need asked for. No needs = every space passes. */
export function meetsNeeds(space: Space, needs: NeedFilter[]): boolean {
  return needs.every((n) => (n === 'parking' ? space.parkingSpots >= PARKING_FILTER_MIN : space.saudiNeeds[n]))
}

// ---------------------------------------------------------------------------
// More from the sentence: day of the week, time of day, must-have words
// (rule-based parser upgrades, agents/D-feature-ai.md §5.1 B2). Read from the free text only.
// ---------------------------------------------------------------------------

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const
export type Weekday = (typeof WEEKDAYS)[number]
export type TimeOfDay = 'morning' | 'afternoon' | 'evening'

export interface BriefExtras {
  weekday: Weekday | null
  timeOfDay: TimeOfDay | null
  /** Must-have words found ("prayer room", "women only", "parking"…), as the Matches filters. */
  needs: NeedFilter[]
}

const WEEKDAY_WORDS: [RegExp, Weekday][] = [
  [/\bsun(?:day)?\b|الأحد|الاحد/i, 'Sunday'],
  [/\bmon(?:day)?\b|الإثنين|الاثنين/i, 'Monday'],
  [/\btue(?:s|sday)?\b|الثلاثاء/i, 'Tuesday'],
  [/\bwed(?:nesday)?\b|الأربعاء|الاربعاء/i, 'Wednesday'],
  [/\bthu(?:rs|rsday)?\b|الخميس/i, 'Thursday'],
  [/\bfri(?:day)?\b|الجمعة/i, 'Friday'],
  [/\bsat(?:urday)?\b|السبت/i, 'Saturday'],
]

const TIME_WORDS: [RegExp, TimeOfDay][] = [
  [/\b(?:evening|night|tonight)\b|after (?:maghrib|isha)|مساء|الليل|ليلة/i, 'evening'],
  [/\bafternoon\b|العصر|بعد الظهر/i, 'afternoon'],
  [/\bmorning\b|صباح/i, 'morning'],
]

const NEED_WORDS: [RegExp, NeedFilter][] = [
  [/\bprayer\b|\bmusalla\b|مصلى/i, 'prayerSpace'],
  [/\bseparate\b|\bmen'?s? and women'?s?\b|رجال ونساء|قسمين/i, 'separateAreas'],
  [/\b(?:women|ladies)[\s-]?only\b|\bonly (?:women|ladies)\b|نساء فقط|للنساء فقط/i, 'womenOnly'],
  [/\bparking\b|مواقف/i, 'parking'],
]

/** Day of the week, time of day and must-have words in a brief's free text. */
export function parseBriefExtras(text: string): BriefExtras {
  const timeOfDay = TIME_WORDS.find(([re]) => re.test(text))?.[1] ?? null
  const found = NEED_WORDS.filter(([re]) => re.test(text)).map(([, n]) => n)
  return {
    weekday: WEEKDAY_WORDS.find(([re]) => re.test(text))?.[1] ?? null,
    timeOfDay,
    needs: NEED_FILTERS.map(([n]) => n).filter((n) => found.includes(n)),
  }
}

/** 'YYYY-MM-DD' of the next `weekday` after `from` (never the same day: bookings need notice). */
export function nextWeekday(weekday: Weekday, from: Date): string {
  const d = new Date(Date.UTC(from.getFullYear(), from.getMonth(), from.getDate()))
  const ahead = (WEEKDAYS.indexOf(weekday) - d.getUTCDay() + 7) % 7 || 7
  d.setUTCDate(d.getUTCDate() + ahead)
  return d.toISOString().slice(0, 10)
}

/**
 * The real counts behind the thinking steps on Matches (DECISION-BRIEF §3 b4), never made up:
 * details read from the brief, example spaces checked, how many are licensed, licensed spaces
 * left out as too small, and how many matches are ranked.
 */
export function matchStats(brief: EventBrief, spaces: Space[] = SPACES) {
  const b = effectiveBrief(brief)
  const licensed = spaces.filter(isLicensed)
  return {
    details: [b.eventType, b.guests, b.city, b.budgetSAR, b.hours].filter((v) => v !== null).length,
    checked: spaces.length,
    licensed: licensed.length,
    tooSmall: b.guests === null ? 0 : licensed.filter((s) => s.capacity < b.guests!).length,
    ranked: matchSpaces(brief, spaces).length,
  }
}
