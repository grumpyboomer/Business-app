import {
  CHOICE_GROUPS,
  OCCASION_IDS,
  OCCASIONS,
  QUESTIONS,
  occasionForEvent,
  spaceSuitsEvent,
  type CheckId,
  type ChoiceGroupDef,
  type ChoiceGroupId,
  type OccasionDef,
  type OccasionId,
  type QuestionDef,
  type QuestionId,
} from '../config/occasions'
import { CATALOGUE } from '../data/catalogue'
import { HOST_ITEMS_VENDOR } from '../data/spaceRules'
import type { Space } from '../data/types'
import type { AddOnTag, CatalogueEdit, CatalogueItem, SpaceNeed, SpaceVendorRules, VendorAccessRules, VendorType } from '../data/vendorTypes'
import { HOUSE_VENDOR_ID, getVendor } from '../data/vendors'
import { LATEST_END, OPEN_FROM, fromMinutes, toMinutes } from './checkout'
import type { Choices, ItemLine } from './pricing'

/**
 * Occasion-aware options (4 Dec 2026, spec 04 §5a and AC1–AC12, AC21, AC24). Pure, no React:
 * which occasions a space offers, which questions, choice groups and catalogue items an occasion
 * shows at a space on a date, the checks before paying, and the event-day timeline for vendors.
 */

export type Answers = Partial<Record<QuestionId, string | number | boolean>>

// ---------------------------------------------------------------------------
// Occasions a space offers
// ---------------------------------------------------------------------------

/** True when the owner offers this occasion at the space: same category as one of its "best for", or allowed by hand. */
export function occasionAllowed(space: Pick<Space, 'bestFor'>, rules: Pick<SpaceVendorRules, 'blocked' | 'alsoAllowed'>, id: OccasionId): boolean {
  if (rules.blocked.includes(id)) return false
  if (rules.alsoAllowed?.includes(id) || spaceSuitsEvent(space.bestFor, id)) return true
  const cat = OCCASIONS[id].category
  return space.bestFor.some((e) => {
    const o = occasionForEvent(e)
    return o !== null && OCCASIONS[o].category === cat
  })
}

/** The occasion the Plan sheet starts on: the brief's (if offered here), else the space's first offered "best for". */
export function startingOccasion(space: Pick<Space, 'bestFor'>, rules: Pick<SpaceVendorRules, 'blocked' | 'alsoAllowed'>, briefEvent: string | null | undefined): OccasionId | null {
  const fromBrief = occasionForEvent(briefEvent as never)
  if (fromBrief) return occasionAllowed(space, rules, fromBrief) ? fromBrief : null
  for (const e of space.bestFor) {
    const o = occasionForEvent(e)
    if (o && occasionAllowed(space, rules, o)) return o
  }
  return OCCASION_IDS.find((o) => occasionAllowed(space, rules, o)) ?? null
}

// ---------------------------------------------------------------------------
// Catalogue: vendor edits and filters
// ---------------------------------------------------------------------------

/** The catalogue with the vendor's own edits (Catalogue tab) applied. */
export function applyCatalogueEdits(edits: Record<string, CatalogueEdit> = {}, base: CatalogueItem[] = CATALOGUE): CatalogueItem[] {
  return base.map((i) => (edits[i.id] ? { ...i, ...edits[i.id] } : i))
}

/** True when the space's vendor policy lets this vendor in. Masa7a's own team and the host always can. */
export function vendorAllowed(rules: Pick<SpaceVendorRules, 'vendorPolicy' | 'approvedVendorIds'>, vendorId: string): boolean {
  if (vendorId === HOUSE_VENDOR_ID || vendorId === HOST_ITEMS_VENDOR) return true
  if (rules.vendorPolicy === 'no-outside-vendors') return false
  if (rules.vendorPolicy === 'approved-list-only') return (rules.approvedVendorIds ?? []).includes(vendorId)
  return true
}

/** True when the space has what the item needs. */
export function spaceHas(rules: Pick<SpaceVendorRules, 'facilities'>, need: SpaceNeed): boolean {
  const f = rules.facilities
  switch (need) {
    case 'power':
      return true
    case 'three-phase':
      return f.threePhase
    case 'wall-fixing':
      return f.wallFixing
    case 'van-access':
      return f.vanAccess
    case 'water':
      return f.water
    case 'kitchen':
      return f.kitchen
  }
}

/** Whole days from `today` to `date` (both 'YYYY-MM-DD'). */
export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000)
}

export type HiddenReason = 'not-for-occasion' | 'space-policy' | 'space-lacks-need' | 'other-city' | 'switched-off'

export interface OfferedItem {
  item: CatalogueItem
  /** Tag the occasion suggests (shown first, "Suggested"). */
  suggested: boolean
  /** Why it can't be added right now (e.g. "Needs 3 days' notice"), or null. */
  unavailable: string | null
}

export interface ChoiceGroupView {
  group: ChoiceGroupDef
  /** Option id → why it is not offered here ("Not at this space"). */
  blocked: Record<string, string>
}

export interface ResolvedOptions {
  occasion: OccasionDef
  questions: QuestionDef[]
  choiceGroups: ChoiceGroupView[]
  /** Items that fit, grouped for display, host items first. `tag` is the add-on tag the group is built from (none for host items). */
  groups: { label: string; tag?: AddOnTag; items: OfferedItem[] }[]
  offered: OfferedItem[]
  hidden: { item: CatalogueItem; reason: HiddenReason }[]
  /** A line about the space's vendor policy ("This space uses its own services"), or null. */
  policyNote: string | null
}

const GROUP_LABEL: Record<AddOnTag, string> = {
  identity: 'Your identity',
  gifts: 'Gifts',
  hospitality: 'Food and coffee',
  meal: 'Food and coffee',
  snacks: 'Snacks',
  'av-basic': 'Sound and screen',
  'av-stage': 'Stage and screen',
  decor: 'Decor and flowers',
  seating: 'Seating',
  kids: 'For the children',
  capture: 'Photos and video',
  gear: 'Gear',
  crew: 'Crew',
  care: 'Cleaning and security',
  entertainment: 'Entertainment',
}

export interface OptionsInput {
  space: Pick<Space, 'id' | 'city' | 'type' | 'saudiNeeds'>
  occasion: OccasionId
  /** 'YYYY-MM-DD' of the event, or null before a date is picked. */
  date: string | null
  /** 'YYYY-MM-DD' today (passed in so the function stays pure). */
  today: string
  rules: SpaceVendorRules
  /** Catalogue with the vendor's edits (applyCatalogueEdits). Defaults to CATALOGUE. */
  catalogue?: CatalogueItem[]
}

/**
 * What the Plan sheet offers for this occasion at this space on this date (AC1–AC4, AC11):
 *   catalogue + host items → active → serves the city → fits the occasion → vendor policy →
 *   the space has what it needs → enough notice (greyed, not hidden).
 */
export function resolveOptions({ space, occasion, date, today, rules, catalogue = CATALOGUE }: OptionsInput): ResolvedOptions {
  const def = OCCASIONS[occasion]
  const hidden: ResolvedOptions['hidden'] = []
  const offered: OfferedItem[] = []
  const host = rules.hostItems ?? []
  // Callers often pass bookingCatalogue(), which already holds the host's extras: list each item once.
  const seen = new Set<string>()
  const items = [...host, ...catalogue].filter((i) => !seen.has(i.id) && Boolean(seen.add(i.id)))
  for (const item of items) {
    const reason: HiddenReason | null = !item.active
      ? 'switched-off'
      : !item.cities.includes(space.city)
        ? 'other-city'
        : !item.tags.some((t) => def.addOnTags.includes(t))
          ? 'not-for-occasion'
          : !vendorAllowed(rules, item.vendorId)
            ? 'space-policy'
            : !(item.needs ?? []).every((n) => spaceHas(rules, n))
              ? 'space-lacks-need'
              : item.onlySpaceTypes && !item.onlySpaceTypes.includes(space.type)
                ? 'space-lacks-need'
                : null
    if (reason) {
      hidden.push({ item, reason })
      continue
    }
    const tooSoon = date !== null && daysUntil(date, today) < item.leadTimeDays
    offered.push({
      item,
      suggested: item.tags.some((t) => def.suggestedTags?.includes(t)),
      unavailable: tooSoon ? `Needs ${item.leadTimeDays} ${item.leadTimeDays === 1 ? "day's" : "days'"} notice` : null,
    })
  }

  // Group: host extras first, then by the item's first tag the occasion asked for, in the occasion's order.
  const groups: ResolvedOptions['groups'] = []
  const push = (label: string, o: OfferedItem, tag?: AddOnTag) => {
    const g = groups.find((x) => x.label === label)
    if (g) g.items.push(o)
    else groups.push(tag ? { label, tag, items: [o] } : { label, items: [o] })
  }
  const hostOffered = offered.filter((o) => o.item.vendorId === HOST_ITEMS_VENDOR)
  hostOffered.forEach((o) => push('From the host', o))
  const order = [...(def.suggestedTags ?? []), ...def.addOnTags.filter((t) => !def.suggestedTags?.includes(t))]
  for (const tag of order) {
    for (const o of offered) {
      if (o.item.vendorId === HOST_ITEMS_VENDOR) continue
      const first = o.item.tags.find((t) => def.addOnTags.includes(t))
      if (first === tag) push(GROUP_LABEL[tag], o, tag)
    }
  }

  const choiceGroups: ChoiceGroupView[] = def.choiceGroups.map((id) => {
    const group = CHOICE_GROUPS[id]
    const blocked: Record<string, string> = {}
    for (const opt of group.options) if (opt.vendorId && !vendorAllowed(rules, opt.vendorId)) blocked[opt.id] = 'Not at this space'
    return { group, blocked }
  })

  // Separate areas is only asked where the space has them.
  const questions = def.questions.filter((q) => q !== 'separate-areas' || space.saudiNeeds.separateAreas).map((q) => QUESTIONS[q])

  const policyNote =
    rules.vendorPolicy === 'no-outside-vendors'
      ? 'This space uses its own services.'
      : rules.vendorPolicy === 'approved-list-only'
        ? 'The owner works with a short list of vendors.'
        : null

  return { occasion: def, questions, choiceGroups, groups, offered, hidden, policyNote }
}

/** Default answers when an occasion is chosen (AC10: separate areas starts on where the space has them). */
export function defaultAnswers(occasion: OccasionId, space: Pick<Space, 'saudiNeeds'>): Answers {
  const def = OCCASIONS[occasion]
  const a: Answers = {}
  if (def.questions.includes('separate-areas') && space.saudiNeeds.separateAreas) a['separate-areas'] = true
  return a
}

// ---------------------------------------------------------------------------
// Choice groups
// ---------------------------------------------------------------------------

export interface GroupState {
  picked: number
  /** Nothing still blocks Continue. Paid groups are always complete (BK-A, P0-2). */
  complete: boolean
  /** True when Continue needs this group: a free choice that defines the event (the film). */
  required: boolean
  /** "Pick 1 film", or null when nothing is needed. Same words as the Plan sheet footer. */
  hint: string | null
  /** A non-blocking note for a paid group part-filled ("You can choose 1 more at no extra cost"). */
  note: string | null
  /** "Optional" at 0 picks of a paid group, else "1 of 2 chosen · up to 4". */
  count: string
  extras: number
}

/** A group is required only when it is free and asks for picks (a defining choice, e.g. the film). Paid groups are optional. */
export function groupRequired(group: Pick<ChoiceGroupDef, 'includedPrice' | 'pickMin'>): boolean {
  return group.includedPrice === 0 && group.pickMin > 0
}

/** Singular and plural nouns for the "Pick N …" hint, where the label is a question. */
const GROUP_NOUN: Partial<Record<ChoiceGroupId, [string, string]>> = {
  film: ['film', 'films'],
}

/** "Pick 1 film", "Pick 2 event identity". */
export function pickHint(group: Pick<ChoiceGroupDef, 'id' | 'label'>, need: number): string {
  const noun = GROUP_NOUN[group.id] ?? [group.label.toLowerCase(), group.label.toLowerCase()]
  return `Pick ${need} ${need === 1 ? noun[0] : noun[1]}`
}

export function groupState(group: ChoiceGroupDef, picks: readonly string[] = []): GroupState {
  const picked = picks.length
  const required = groupRequired(group)
  const need = required ? Math.max(0, group.pickMin - picked) : 0
  const short = !required && picked > 0 && picked < group.pickMin ? group.pickMin - picked : 0
  const of = group.pickMin > 0 ? `${picked} of ${group.pickMin} chosen` : `${picked} chosen`
  const count = !required && group.includedPrice > 0 && picked === 0 ? 'Optional' : group.pickMax > group.pickMin ? `${of} · up to ${group.pickMax}` : of
  return {
    picked,
    complete: need === 0,
    required,
    hint: need > 0 ? pickHint(group, need) : null,
    note: short > 0 ? `You can choose ${short} more at no extra cost.` : null,
    count,
    extras: Math.max(0, picked - group.pickMin),
  }
}

/** Toggles a pick. Returns null when the group is full (AC6: it does not select). */
export function togglePick(group: ChoiceGroupDef, picks: readonly string[], optionId: string): string[] | null {
  if (picks.includes(optionId)) return picks.filter((p) => p !== optionId)
  if (group.pickMax === 1 && group.pickMin <= 1) return [optionId]
  if (picks.length >= group.pickMax) return null
  return [...picks, optionId]
}

/** The first group that still blocks Continue, with the words the footer and the inline error share. */
export function firstIncomplete(views: readonly ChoiceGroupView[], choices: Choices): { groupId: ChoiceGroupId; message: string } | null {
  for (const v of views) {
    const s = groupState(v.group, choices[v.group.id] ?? [])
    if (!s.complete && s.hint) return { groupId: v.group.id, message: s.hint }
  }
  return null
}

// ---------------------------------------------------------------------------
// Switching occasion (AC12)
// ---------------------------------------------------------------------------

/**
 * What changes when the renter switches occasion: date, time and guests stay; answers and picks
 * that the new occasion does not ask for are cleared; items it does not offer are removed.
 */
export function switchOccasion(
  current: { answers: Answers; choices: Choices; items: ItemLine[] },
  next: ResolvedOptions,
  space: Pick<Space, 'saudiNeeds'>,
): { answers: Answers; choices: Choices; items: ItemLine[]; removed: number } {
  const qs = new Set(next.questions.map((q) => q.id))
  const answers: Answers = { ...defaultAnswers(next.occasion.id, space) }
  for (const [k, v] of Object.entries(current.answers) as [QuestionId, Answers[QuestionId]][]) if (qs.has(k) && v !== undefined) answers[k] = v
  const groups = new Set(next.choiceGroups.map((g) => g.group.id))
  const choices: Choices = {}
  for (const [k, v] of Object.entries(current.choices) as [ChoiceGroupId, string[]][]) if (groups.has(k)) choices[k] = v
  const ok = new Set(next.offered.filter((o) => !o.unavailable).map((o) => o.item.id))
  const items = current.items.filter((l) => ok.has(l.itemId))
  return { answers, choices, items, removed: current.items.length - items.length }
}

// ---------------------------------------------------------------------------
// Checks before paying
// ---------------------------------------------------------------------------

export interface CheckResult {
  id: CheckId
  ok: boolean
  message: string
}

/** 'HH:MM' found in a curfew text ("Amplified sound off by 23:00"), or null. */
export function curfewTime(text: string): string | null {
  return /(\d{2}:\d{2})/.exec(text)?.[1] ?? null
}

export function runChecks(input: {
  space: Pick<Space, 'name' | 'type' | 'capacity' | 'saudiNeeds'>
  occasion: OccasionId
  rules: SpaceVendorRules
  guests: number | null
  endTime: string | null
  isPublic: boolean
}): CheckResult[] {
  const { space, rules, guests, endTime } = input
  const def = OCCASIONS[input.occasion]
  return def.checks.map((id): CheckResult => {
    switch (id) {
      case 'gea-permit-if-public':
        return input.isPublic
          ? { id, ok: false, message: 'Open to the public: a GEA permit is needed (about 30 working days).' }
          : { id, ok: true, message: 'Private event: no event permit needed.' }
      case 'sound-curfew': {
        const t = curfewTime(space.saudiNeeds.soundCurfew)
        if (/no amplified/i.test(space.saudiNeeds.soundCurfew)) return { id, ok: false, message: `${space.saudiNeeds.soundCurfew}. Keep music low.` }
        if (t && endTime && toMinutes(endTime) > toMinutes(t)) return { id, ok: false, message: `${space.saudiNeeds.soundCurfew}; your event ends at ${endTime}.` }
        return { id, ok: true, message: space.saudiNeeds.soundCurfew }
      }
      case 'separate-areas':
        return space.saudiNeeds.separateAreas
          ? { id, ok: true, message: "Separate men's and women's areas." }
          : { id, ok: false, message: "No separate men's and women's areas here." }
      case 'prayer-space':
        return space.saudiNeeds.prayerSpace ? { id, ok: true, message: 'Prayer space on site.' } : { id, ok: false, message: 'No prayer space on site.' }
      case 'power-for-av':
        return { id, ok: true, message: rules.access.powerNotes }
      case 'load-in-access': {
        const a = rules.access
        const ok = a.loadingBay || a.liftForGear
        return { id, ok, message: ok ? `Vendors: ${a.entranceNotes}` : `No loading bay or goods lift. ${a.entranceNotes}` }
      }
      case 'filming-permit':
        return space.type === 'shop'
          ? { id, ok: false, message: 'Street-facing glass: filming the street may need a municipal permit.' }
          : { id, ok: true, message: 'Filming inside only: no filming permit needed.' }
      case 'food-allowed':
        return rules.facilities.kitchen || rules.vendorPolicy !== 'no-outside-vendors'
          ? { id, ok: true, message: 'Outside catering allowed.' }
          : { id, ok: false, message: 'Food only from the host.' }
      case 'guest-cap':
        return guests !== null && guests > space.capacity
          ? { id, ok: false, message: `${guests} guests is more than ${space.name} holds (${space.capacity}).` }
          : { id, ok: true, message: `Fits up to ${space.capacity} guests.` }
    }
  })
}

// ---------------------------------------------------------------------------
// Event-day timeline (AC21, AC24)
// ---------------------------------------------------------------------------

/** Minutes a choice-group pick needs on site, by what the vendor does. */
const PICK_SETUP: Partial<Record<VendorType, [number, number]>> = {
  signage: [15, 10],
  printing: [10, 5],
  branding: [45, 30],
  flowers: [45, 30],
  decor: [45, 30],
  coffee: [30, 20],
  entertainment: [10, 10],
  'photo-video': [20, 15],
}

export interface VendorVisit {
  vendorId: string
  setupMinutes: number
  packDownMinutes: number
}

/** One visit per vendor on the booking: the longest set-up and pack-down of its items and picks. Host items need no visit. */
export function vendorVisits(items: readonly ItemLine[], choices: Choices, catalogue: CatalogueItem[] = CATALOGUE): VendorVisit[] {
  const visits = new Map<string, VendorVisit>()
  const add = (vendorId: string, setup: number, pack: number) => {
    if (vendorId === HOST_ITEMS_VENDOR) return
    const v = visits.get(vendorId) ?? { vendorId, setupMinutes: 0, packDownMinutes: 0 }
    visits.set(vendorId, { vendorId, setupMinutes: Math.max(v.setupMinutes, setup), packDownMinutes: Math.max(v.packDownMinutes, pack) })
  }
  for (const l of items) {
    const item = catalogue.find((i) => i.id === l.itemId)
    if (item) add(item.vendorId, item.setupMinutes, item.packDownMinutes)
  }
  for (const [gid, picks] of Object.entries(choices) as [ChoiceGroupId, string[]][]) {
    for (const p of picks ?? []) {
      const opt = CHOICE_GROUPS[gid]?.options.find((o) => o.id === p)
      if (!opt?.vendorId) continue
      const [s, d] = PICK_SETUP[opt.vendorType ?? 'printing'] ?? [15, 10]
      add(opt.vendorId, s, d)
    }
  }
  return [...visits.values()]
}

export interface TimelineRow {
  vendorId: string
  arrive: string
  setupDoneBy: string
  packDownBy: string
  /** Minutes the set-up runs past the guests' arrival (0 = fits). */
  setupShortBy: number
  /** Minutes the pack-down runs past the latest departure (0 = fits). */
  packShortBy: number
}

export interface Timeline {
  /** When vendors may arrive and must be gone. */
  windowFrom: string
  windowTo: string
  guestsArrive: string
  guestsLeave: string
  rows: TimelineRow[]
  /** Arrivals were spread 15 minutes apart (no loading bay). */
  staggered: boolean
  staggerReason: string | null
}

/** Gap between vendor arrivals at a space with no loading bay. */
export const STAGGER_MIN = 15
/** Vendors aim to be ready this long before guests arrive. */
const READY_BUFFER_MIN = 15

const clampTime = (m: number) => Math.max(0, Math.min(24 * 60 - 1, m))

/**
 * Builds the shared timeline: each vendor arrives as late as it can while being ready 15 minutes
 * before guests, never before the space opens to vendors. With no loading bay, arrivals are
 * spread 15 minutes apart (longest set-up first). Pack-down starts when guests leave.
 */
export function buildTimeline(input: { start: string; end: string; guestsArrive?: string | null; guestsLeave?: string | null; access: Pick<VendorAccessRules, 'earliestArrivalMin' | 'latestDepartureMin' | 'loadingBay'>; visits: VendorVisit[] }): Timeline {
  const S = toMinutes(input.start)
  const E = toMinutes(input.end) || 24 * 60
  const G = Math.min(Math.max(input.guestsArrive ? toMinutes(input.guestsArrive) : S, S), E)
  const L = Math.max(Math.min(input.guestsLeave ? toMinutes(input.guestsLeave) : E, E), G)
  const from = S - input.access.earliestArrivalMin
  const to = E + input.access.latestDepartureMin
  const sorted = [...input.visits].sort((a, b) => b.setupMinutes - a.setupMinutes || a.vendorId.localeCompare(b.vendorId))
  const arrivals = sorted.map((v) => ({ v, at: Math.max(from, G - v.setupMinutes - (v.setupMinutes > 0 ? READY_BUFFER_MIN : 0)) }))
  arrivals.sort((a, b) => a.at - b.at || b.v.setupMinutes - a.v.setupMinutes)
  let staggered = false
  if (!input.access.loadingBay) {
    for (let i = 1; i < arrivals.length; i++) {
      if (arrivals[i].at < arrivals[i - 1].at + STAGGER_MIN) {
        arrivals[i].at = arrivals[i - 1].at + STAGGER_MIN
        staggered = true
      }
    }
  }
  const rows: TimelineRow[] = arrivals.map(({ v, at }) => {
    const done = at + v.setupMinutes
    const packed = L + v.packDownMinutes
    return {
      vendorId: v.vendorId,
      arrive: fromMinutes(clampTime(at)),
      setupDoneBy: fromMinutes(clampTime(done)),
      packDownBy: fromMinutes(clampTime(packed)),
      setupShortBy: Math.max(0, done - G),
      packShortBy: Math.max(0, packed - to),
    }
  })
  return {
    windowFrom: fromMinutes(clampTime(from)),
    windowTo: fromMinutes(clampTime(to)),
    guestsArrive: fromMinutes(G),
    guestsLeave: fromMinutes(clampTime(L)),
    rows,
    staggered,
    staggerReason: staggered ? 'Arrivals are 15 minutes apart: the space has no loading bay.' : null,
  }
}

export interface FitFix {
  label: string
  patch: { startTime?: string; quantity?: number; guestsArrive?: string | null; guestsLeave?: string | null }
}

export interface FitWarning {
  vendorId: string
  kind: 'setup' | 'pack'
  message: string
  fixes: FitFix[]
}

const up15 = (m: number) => Math.ceil(m / 15) * 15

/**
 * Plain-words warnings with one-tap fixes for vendors whose set-up or pack-down does not fit the
 * owner's access window (AC21). Shown in the Plan sheet before paying.
 */
export function fitWarnings(t: Timeline, visits: VendorVisit[], booking: { unit: 'hour' | 'day'; quantity: number; startTime: string; endTime: string }): FitWarning[] {
  const out: FitWarning[] = []
  const S = toMinutes(booking.startTime)
  const E = toMinutes(booking.endTime)
  for (const row of t.rows) {
    const visit = visits.find((v) => v.vendorId === row.vendorId)!
    const name = getVendor(row.vendorId)?.name ?? 'A vendor'
    if (row.setupShortBy > 0) {
      const fixes: FitFix[] = []
      const later = toMinutes(t.guestsArrive) + up15(row.setupShortBy)
      if (later <= E - 60) fixes.push({ label: `Guests arrive at ${fromMinutes(later)}`, patch: { guestsArrive: fromMinutes(later) } })
      const h = Math.ceil(row.setupShortBy / 60)
      if (booking.unit === 'hour' && S - h * 60 >= toMinutes(OPEN_FROM)) {
        fixes.push({ label: `Add ${h} ${h === 1 ? 'hour' : 'hours'} before`, patch: { startTime: fromMinutes(S - h * 60), quantity: booking.quantity + h, guestsArrive: t.guestsArrive } })
      }
      const opens = t.windowFrom === booking.startTime ? `vendors can only come in at ${t.windowFrom}` : `the space opens to vendors at ${t.windowFrom}`
      out.push({
        vendorId: row.vendorId,
        kind: 'setup',
        message: `${name} needs ${visit.setupMinutes} min to set up; ${opens}. Have guests arrive at ${fromMinutes(later)}, or add ${h} ${h === 1 ? 'hour' : 'hours'} before.`,
        fixes,
      })
    }
    if (row.packShortBy > 0) {
      const fixes: FitFix[] = []
      const earlier = toMinutes(t.guestsLeave) - up15(row.packShortBy)
      if (earlier >= toMinutes(t.guestsArrive) + 60) fixes.push({ label: `Guests leave at ${fromMinutes(earlier)}`, patch: { guestsLeave: fromMinutes(earlier) } })
      const h = Math.ceil(row.packShortBy / 60)
      if (booking.unit === 'hour' && E + h * 60 <= toMinutes(LATEST_END)) {
        fixes.push({ label: `Add ${h} ${h === 1 ? 'hour' : 'hours'} after`, patch: { quantity: booking.quantity + h, guestsLeave: t.guestsLeave } })
      }
      out.push({
        vendorId: row.vendorId,
        kind: 'pack',
        message: `${name} needs ${visit.packDownMinutes} min to pack down; vendors must be out by ${t.windowTo}.`,
        fixes,
      })
    }
  }
  return out
}
