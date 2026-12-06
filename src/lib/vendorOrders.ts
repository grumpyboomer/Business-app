import { CHOICE_GROUPS, OCCASIONS, type ChoiceGroupId, type OccasionId } from '../config/occasions'
import { WEEKEND_DAYS, type BookingUnit } from '../config/business'
import { CATALOGUE } from '../data/catalogue'
import { HOST_ITEMS_VENDOR } from '../data/spaceRules'
import type { CatalogueItem, SpaceVendorRules } from '../data/vendorTypes'
import { HOUSE_VENDOR_ID } from '../data/vendors'
import { STATUS_EMOJI } from './emoji'
import { endTimeOf, fromMinutes, toMinutes } from './checkout'
import { buildTimeline, vendorVisits, type Answers } from './options'
import { choiceLines, itemLineLabel, itemVendorCost, withMargin, type Choices, type ItemLine } from './pricing'
import type { Role } from './tabs'

/**
 * Vendor orders: one vendor's part of one booking (4 Dec 2026, spec 04 §5c–5d, AC13–AC24).
 * A pure status machine: which action moves an order where, and who may take it. The journey
 * stores the orders (journey.vendor.orders); screens call `applyVendorAction` through the reducer.
 *
 *   requested ──accept──▶ accepted ──approve-access──▶ access-approved ("Scheduled")
 *       │                    │  └─suggest-time─▶ (owner: changed) ──accept-time──▶ access-approved
 *   quote-needed ─send-price▶ quoted ─accept-price─▶ accepted
 *   access-approved ─on-my-way▶ on-the-way ─set-up-done▶ set-up ─packed-down▶ completed ─pay-out▶ paid-out
 *   decline / decline-access → declined · cancel → cancelled · report-issue → issue-reported
 *   accepted (owner: changed) ──decline-time──▶ declined ("Can't make the host's time", vendor only)
 */

export type VendorOrderStatus =
  | 'requested'
  | 'quote-needed'
  | 'quoted'
  | 'accepted'
  | 'access-approved'
  | 'declined'
  | 'on-the-way'
  | 'set-up'
  | 'completed'
  | 'paid-out'
  | 'cancelled'
  | 'issue-reported'

export const VENDOR_ORDER_STATUSES: readonly VendorOrderStatus[] = [
  'requested', 'quote-needed', 'quoted', 'accepted', 'access-approved', 'declined', 'on-the-way', 'set-up', 'completed', 'paid-out', 'cancelled', 'issue-reported',
]

export type Actor = Role | 'masa7a'
export type OwnerAccess = 'pending' | 'approved' | 'changed' | 'declined'

export interface VendorOrderLine {
  itemId: string | null
  label: string
  qty: number
  /** What the vendor gets for the line (before Masa7a's margin); null until the vendor prices it. */
  vendorCost: number | null
}

export interface VendorTimeline {
  vendorArrive: string
  setupDoneBy: string
  guestsArrive: string
  eventEnds: string
  packDownBy: string
}

export interface VendorOrder {
  /** "VO-2048-1" */
  id: string
  bookingRef: string
  spaceId: string
  vendorId: string
  occasion: OccasionId | null
  /** 'YYYY-MM-DD' */
  date: string
  guests: number | null
  lines: VendorOrderLine[]
  /** What the renter told the vendor: sign text, logo, dietary notes, picks. */
  brief: { label: string; value: string }[]
  status: VendorOrderStatus
  timeline: VendorTimeline
  /** Arrival the owner suggested instead ('HH:MM'), while ownerAccess = 'changed'. */
  suggestedArrive?: string
  ownerAccess: OwnerAccess
  ownerNote?: string
  /** Sample set-up photo path (demo). */
  proofPhoto?: string
  /** Why it was declined. */
  declineReason?: string
  /** The vendor's "What's included" note sent with a price (optional). */
  quoteNote?: string
  history: { at: string; status: VendorOrderStatus; by: Actor }[]
  /** The order before the last action, for Undo (one step). */
  undo?: Omit<VendorOrder, 'undo'>
}

export type VendorAction =
  | 'accept'
  | 'decline'
  | 'send-price'
  | 'accept-price'
  | 'decline-price'
  | 'approve-access'
  | 'suggest-time'
  | 'decline-access'
  | 'accept-time'
  | 'decline-time'
  | 'on-my-way'
  | 'set-up-done'
  | 'packed-down'
  | 'pay-out'
  | 'cancel'
  | 'report-issue'

/** Who may take each action, and from which statuses. */
export const TRANSITIONS: Record<VendorAction, { from: readonly VendorOrderStatus[]; by: readonly Actor[] }> = {
  accept: { from: ['requested'], by: ['vendor', 'masa7a'] },
  decline: { from: ['requested', 'quote-needed'], by: ['vendor'] },
  'send-price': { from: ['quote-needed'], by: ['vendor'] },
  'accept-price': { from: ['quoted'], by: ['renter'] },
  'decline-price': { from: ['quoted'], by: ['renter'] },
  'approve-access': { from: ['accepted'], by: ['owner', 'masa7a'] },
  'suggest-time': { from: ['accepted'], by: ['owner'] },
  'decline-access': { from: ['accepted'], by: ['owner'] },
  'accept-time': { from: ['accepted'], by: ['vendor'] },
  'decline-time': { from: ['accepted'], by: ['vendor'] },
  'on-my-way': { from: ['access-approved'], by: ['vendor'] },
  'set-up-done': { from: ['on-the-way'], by: ['vendor'] },
  'packed-down': { from: ['set-up'], by: ['vendor'] },
  'pay-out': { from: ['completed'], by: ['masa7a'] },
  cancel: { from: ['requested', 'quote-needed', 'quoted', 'accepted', 'access-approved'], by: ['renter', 'masa7a'] },
  'report-issue': { from: ['set-up', 'completed'], by: ['renter', 'owner'] },
}

export interface ActionContext {
  by: Actor
  /** ISO time of the action. */
  at: string
  /** The space approves verified vendors by itself (rules.vendorApproval = 'auto-for-verified'). */
  autoApprove?: boolean
  /** send-price: the vendor's price for the quote lines (SAR, before margin). */
  price?: number
  /** suggest-time: the arrival the owner suggests ('HH:MM'). */
  arrive?: string
  /** set-up-done: the set-up photo. */
  photo?: string
  reason?: string
  note?: string
}

/** True when `by` may take `action` on the order now. */
export function canAct(order: Pick<VendorOrder, 'status' | 'ownerAccess'>, action: VendorAction, by: Actor): boolean {
  const t = TRANSITIONS[action]
  if (!t.from.includes(order.status) || !t.by.includes(by)) return false
  if (action === 'accept-time' || action === 'decline-time') return order.ownerAccess === 'changed'
  if (action === 'approve-access' || action === 'suggest-time' || action === 'decline-access') return order.ownerAccess === 'pending'
  return true
}

/** After an accept: scheduled at once when the space auto-approves verified vendors, otherwise waiting for the owner. */
const afterAccept = (autoApprove: boolean | undefined): { status: VendorOrderStatus; ownerAccess: OwnerAccess } =>
  autoApprove ? { status: 'access-approved', ownerAccess: 'approved' } : { status: 'accepted', ownerAccess: 'pending' }

/** Applies an action. Returns the order unchanged (same object) when the action is not allowed. */
export function applyVendorAction(order: VendorOrder, action: VendorAction, ctx: ActionContext): VendorOrder {
  if (!canAct(order, action, ctx.by)) return order
  const { undo: _drop, ...before } = order
  void _drop
  let next: VendorOrder = { ...order }
  switch (action) {
    case 'accept':
    case 'accept-price':
      next = { ...next, ...afterAccept(ctx.autoApprove) }
      break
    case 'decline':
      next = { ...next, status: 'declined', declineReason: ctx.reason ?? 'Not free that day' }
      break
    case 'decline-price':
      next = { ...next, status: 'cancelled' }
      break
    case 'send-price': {
      if (!(ctx.price && ctx.price > 0)) return order
      let left = ctx.price
      const lines = order.lines.map((l) => {
        if (l.vendorCost !== null) return l
        const cost = left
        left = 0
        return { ...l, vendorCost: cost }
      })
      next = { ...next, lines, status: 'quoted', quoteNote: ctx.note?.trim() ? ctx.note.trim().slice(0, 200) : undefined }
      break
    }
    case 'approve-access':
      next = { ...next, status: 'access-approved', ownerAccess: 'approved', ownerNote: ctx.note }
      break
    case 'suggest-time': {
      if (!ctx.arrive) return order
      next = { ...next, ownerAccess: 'changed', suggestedArrive: ctx.arrive, ownerNote: ctx.note }
      break
    }
    case 'decline-access':
      next = { ...next, status: 'declined', ownerAccess: 'declined', declineReason: ctx.reason ?? 'The owner can’t host this visit' }
      break
    case 'accept-time':
      next = { ...next, status: 'access-approved', ownerAccess: 'approved', suggestedArrive: undefined, timeline: effectiveTimeline(order) }
      break
    case 'decline-time':
      next = { ...next, status: 'declined', declineReason: ctx.reason ?? CANT_MAKE_TIME }
      break
    case 'on-my-way':
      next = { ...next, status: 'on-the-way' }
      break
    case 'set-up-done':
      next = { ...next, status: 'set-up', proofPhoto: ctx.photo ?? order.proofPhoto }
      break
    case 'packed-down':
      next = { ...next, status: 'completed' }
      break
    case 'pay-out':
      next = { ...next, status: 'paid-out' }
      break
    case 'cancel':
      next = { ...next, status: 'cancelled' }
      break
    case 'report-issue':
      next = { ...next, status: 'issue-reported' }
      break
  }
  return { ...next, history: [...order.history, { at: ctx.at, status: next.status, by: ctx.by }], undo: before }
}

/** The reason recorded when the vendor can't make the host's suggested time. */
export const CANT_MAKE_TIME = 'Can’t make the host’s time'

/**
 * The timeline as it would run: while the host's suggested arrival is pending, arrival and
 * set-up move by the same amount (set-up is never before arrival, AC-V5).
 */
export function effectiveTimeline(o: Pick<VendorOrder, 'timeline' | 'suggestedArrive' | 'ownerAccess'>): VendorTimeline {
  const t = o.timeline
  if (!o.suggestedArrive || o.ownerAccess !== 'changed') return t
  const shift = toMinutes(o.suggestedArrive) - toMinutes(t.vendorArrive)
  const setupMin = Math.max(0, toMinutes(t.setupDoneBy) - toMinutes(t.vendorArrive))
  const done = Math.min(23 * 60 + 59, Math.max(toMinutes(o.suggestedArrive) + setupMin, toMinutes(t.setupDoneBy) + shift))
  return { ...t, vendorArrive: o.suggestedArrive, setupDoneBy: fromMinutes(done) }
}

/** Puts back the order as it was before its last action (Undo in the banner). */
export function undoVendorAction(order: VendorOrder): VendorOrder {
  return order.undo ? { ...order.undo } : order
}

// ---------------------------------------------------------------------------
// Making orders from a booking
// ---------------------------------------------------------------------------

export interface BookingForOrders {
  reference: string
  spaceId: string
  unit: BookingUnit
  quantity: number
  date: string | null
  startTime: string | null
  guests: number | null
  occasion: OccasionId | null
  answers: Answers
  choices: Choices
  items: ItemLine[]
  guestsArrive: string | null
  guestsLeave: string | null
}

const ANSWER_LABELS: Partial<Record<string, string>> = {
  'company-name-on-signs': 'Name on the signs',
  'brand-files': 'Logo file',
  dietary: 'Allergies or diets',
  'kids-count': 'Children',
  'shoot-type': 'Shoot type',
  'crew-size': 'Crew size',
  'separate-areas': "Separate men's and women's areas",
  'stage-or-screen': 'Stage and screen',
  'teams-count': 'Teams',
  'pieces-count': 'Pieces',
}

/** The brief a vendor sees: answers, then the picks that vendor makes. */
function briefFor(b: BookingForOrders, vendorId: string): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = []
  for (const [k, v] of Object.entries(b.answers)) {
    if (v === undefined || v === '' || v === false) continue
    out.push({ label: ANSWER_LABELS[k] ?? k, value: v === true ? 'Yes' : String(v) })
  }
  for (const [gid, picks] of Object.entries(b.choices) as [ChoiceGroupId, string[]][]) {
    const g = CHOICE_GROUPS[gid]
    if (!g) continue
    const mine = g.options.filter((o) => picks?.includes(o.id) && (o.vendorId === vendorId || gid === 'film'))
    if (mine.length) out.push({ label: g.label, value: mine.map((o) => o.label).join(', ') })
  }
  return out
}

/** "VO-2048-1" */
export const orderId = (reference: string, n: number) => `VO-${reference.replace(/^MS7-/, '')}-${n}`

/**
 * One order per vendor on a confirmed booking (host extras need none). Priced lines start as
 * `requested`, a vendor with any "priced by the vendor" line as `quote-needed`. Masa7a's own team
 * accepts its part at once; the space's approval rule then decides the owner step.
 */
export function ordersForBooking(b: BookingForOrders, rules: SpaceVendorRules, at: string, catalogue: CatalogueItem[] = CATALOGUE): VendorOrder[] {
  if (!b.date || !b.startTime) return []
  const hours = b.unit === 'hour' ? b.quantity : 10
  const end = endTimeOf(b.startTime, hours)
  const visits = vendorVisits(b.items, b.choices, catalogue)
  if (visits.length === 0) return []
  const t = buildTimeline({ start: b.startTime, end, guestsArrive: b.guestsArrive, guestsLeave: b.guestsLeave, access: rules.access, visits })

  const linesBy = new Map<string, VendorOrderLine[]>()
  const add = (vendorId: string, line: VendorOrderLine) => linesBy.set(vendorId, [...(linesBy.get(vendorId) ?? []), line])
  for (const l of b.items) {
    const item = catalogue.find((i) => i.id === l.itemId)
    if (!item || item.vendorId === HOST_ITEMS_VENDOR) continue
    add(item.vendorId, { itemId: item.id, label: itemLineLabel(item, l.qty), qty: l.qty, vendorCost: itemVendorCost(item, l.qty) })
  }
  for (const line of choiceLines(b.choices, b.guests)) {
    if (!line.vendorId) continue
    const gid = line.id.split(':')[1] as ChoiceGroupId
    const picks = (b.choices[gid] ?? []).map((p) => CHOICE_GROUPS[gid].options.find((o) => o.id === p)?.label).filter(Boolean)
    add(line.vendorId, { itemId: null, label: line.id.startsWith('group:') ? `${CHOICE_GROUPS[gid].label}: ${picks.join(', ')}` : line.label, qty: line.qty ?? 1, vendorCost: line.vendorCost ?? 0 })
  }
  // Picks inside a group with no price of its own (e.g. the film) still need the vendor's visit: no line, no order.

  const orders: VendorOrder[] = []
  let n = 1
  for (const row of t.rows) {
    const lines = linesBy.get(row.vendorId)
    if (!lines?.length) continue
    const quote = lines.some((l) => l.vendorCost === null)
    const house = row.vendorId === HOUSE_VENDOR_ID
    let order: VendorOrder = {
      id: orderId(b.reference, n++),
      bookingRef: b.reference,
      spaceId: b.spaceId,
      vendorId: row.vendorId,
      occasion: b.occasion,
      date: b.date,
      guests: b.guests,
      lines,
      brief: briefFor(b, row.vendorId),
      status: quote ? 'quote-needed' : 'requested',
      timeline: { vendorArrive: row.arrive, setupDoneBy: row.setupDoneBy, guestsArrive: t.guestsArrive, eventEnds: t.guestsLeave, packDownBy: row.packDownBy },
      ownerAccess: 'pending',
      history: [{ at, status: quote ? 'quote-needed' : 'requested', by: 'renter' }],
    }
    if (house && !quote) {
      order = applyVendorAction(order, 'accept', { by: 'masa7a', at, autoApprove: rules.vendorApproval === 'auto-for-verified' })
      delete order.undo
    }
    orders.push(order)
  }
  return orders
}

// ---------------------------------------------------------------------------
// Money and wording
// ---------------------------------------------------------------------------

/** What the vendor is paid for the order (their price in full; Masa7a's margin is on the renter's side). */
export function orderVendorTotal(o: Pick<VendorOrder, 'lines'>): number {
  return o.lines.reduce((s, l) => s + (l.vendorCost ?? 0), 0)
}

/** What the renter pays for the order (vendor price plus Masa7a's margin). */
export function orderRenterTotal(o: Pick<VendorOrder, 'lines'>): number {
  return o.lines.reduce((s, l) => s + (l.vendorCost === null ? 0 : withMargin(l.vendorCost)), 0)
}

export const hasQuoteLines = (o: Pick<VendorOrder, 'lines'>) => o.lines.some((l) => l.vendorCost === null)

const addDaysIso = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Payout day: one working day after completion (demo rule; Friday and Saturday are the weekend). */
export function payoutDate(completedOn: string): string {
  let d = addDaysIso(completedOn, 1)
  while (WEEKEND_DAYS.includes(new Date(`${d}T00:00:00Z`).getUTCDay())) d = addDaysIso(d, 1)
  return d
}

/** When the order was completed ('YYYY-MM-DD'), from its history. */
export function completedOn(o: Pick<VendorOrder, 'history' | 'date'>): string | null {
  const h = [...o.history].reverse().find((x) => x.status === 'completed')
  return h ? h.at.slice(0, 10) : null
}

/** Paid, pending (with the payout day) or not earned yet. A completed order counts as paid once its payout day has passed. */
export function payoutState(o: VendorOrder, today: string): { kind: 'paid' | 'pending' | 'none'; on: string | null } {
  if (o.status === 'paid-out') return { kind: 'paid', on: completedOn(o) ? payoutDate(completedOn(o)!) : o.date }
  if (o.status !== 'completed') return { kind: 'none', on: null }
  const on = payoutDate(completedOn(o) ?? o.date)
  return on < today ? { kind: 'paid', on } : { kind: 'pending', on }
}

/** Pill tones. `info` (scheduled) is new and must not look like the action tone. */
export type PillTone = 'action' | 'wait' | 'info' | 'good' | 'done' | 'muted' | 'bad'

export interface StatusPillView {
  /** The shared status word for <StatusPill status> (its emoji comes from lib/emoji.ts STATUS_ALIAS). */
  status: string
  label: string
  tone: PillTone
  /** Decorative emoji from lib/emoji.ts (aria-hidden beside the label); none for declined and cancelled. */
  emoji?: string
}

/**
 * Status pill text, tone and emoji, from the point of view of who is looking (pills always carry text).
 * Emoji follow lib/emoji.ts (EMOJI-SYSTEM §8): the one who must act sees 🔔, the one waiting ⏳.
 * The owner never sees the vendor's payout: completed and paid both read "Done".
 */
export function statusPill(o: VendorOrder, viewer: Actor): StatusPillView {
  const E = STATUS_EMOJI
  const pill = (status: keyof typeof STATUS_EMOJI | 'declined' | 'cancelled', label: string, tone: PillTone): StatusPillView =>
    // 'requested' is the vendor order word for "needs an answer" in STATUS_ALIAS, so the waiting side passes 'waiting'.
    ({ status: status === 'requested' ? 'waiting' : status, label, tone, emoji: status === 'declined' || status === 'cancelled' ? undefined : E[status] })
  const waiting = (label: string) => pill('requested', label, 'wait')
  switch (o.status) {
    case 'requested':
      return viewer === 'vendor' ? pill('needs-answer', 'Needs your answer', 'action') : waiting('Waiting to confirm')
    case 'quote-needed':
      return viewer === 'vendor' ? pill('quote-needed', 'Send a price', 'action') : waiting('Waiting for a price')
    case 'quoted':
      return viewer === 'renter' ? pill('needs-answer', 'Price ready', 'action') : waiting('Price sent')
    case 'accepted':
      if (o.ownerAccess === 'changed') return pill('time-suggested', 'New time suggested', viewer === 'vendor' ? 'action' : 'wait')
      return viewer === 'owner' ? pill('needs-answer', 'Needs your answer', 'action') : waiting('Waiting for the host')
    case 'access-approved':
      return pill('upcoming', `Scheduled · arrives ${o.timeline.vendorArrive}`, 'info')
    case 'declined':
      return pill('declined', 'Declined', 'muted')
    case 'on-the-way':
      return pill('on-the-way', 'On the way', 'good')
    case 'set-up':
      return pill('in-progress', 'Set up · photo sent', 'good')
    case 'completed':
      return pill('done', 'Done', 'done')
    case 'paid-out':
      return viewer === 'vendor' || viewer === 'masa7a' ? pill('paid-out', 'Paid', 'done') : pill('done', 'Done', 'done')
    case 'cancelled':
      return pill('cancelled', 'Cancelled', 'muted')
    case 'issue-reported':
      return pill('issue', 'Issue reported', 'bad')
  }
}

// ---------------------------------------------------------------------------
// Progress and the one next step
// ---------------------------------------------------------------------------

/** The five delivery steps of the StepTracker (emoji from lib/emoji.ts, beside the label). */
export const TRACKER_STEPS: readonly { label: string; emoji: string }[] = [
  { label: 'Accepted', emoji: STATUS_EMOJI.confirmed },
  { label: 'Host OK', emoji: STATUS_EMOJI['access-approved'] },
  { label: 'On the way', emoji: STATUS_EMOJI['on-the-way'] },
  { label: 'Set up', emoji: STATUS_EMOJI['in-progress'] },
  { label: 'Packed down', emoji: STATUS_EMOJI['packed-down'] },
]

/** How many of the five steps are done (0–5). Declined and cancelled orders show no tracker. */
export function trackerStep(o: Pick<VendorOrder, 'status' | 'history'>): number {
  switch (o.status) {
    case 'accepted':
      return 1
    case 'access-approved':
      return 2
    case 'on-the-way':
      return 3
    case 'set-up':
      return 4
    case 'completed':
    case 'paid-out':
      return 5
    case 'issue-reported':
      return o.history.some((h) => h.status === 'completed') ? 5 : 4
    default:
      return 0
  }
}

/** True when the order shows a tracker at all. */
export const hasTracker = (o: Pick<VendorOrder, 'status'>) => o.status !== 'declined' && o.status !== 'cancelled'

export interface NextStep {
  /** The primary action, or null when nothing is the viewer's to do. */
  action: VendorAction | null
  /** Button text (empty when there is no button). */
  label: string
  enabled: boolean
  /** Why it is disabled: before the event date, or after it. */
  reason?: 'before-event' | 'after-event'
  /** The secondary action, if any (Decline, Can't make HH:MM). */
  secondary?: { action: VendorAction; label: string }
  /** The line under the buttons. */
  note: string
}

const shortDay = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '')

/**
 * The viewer's one next step on an order (spec §4.3 bottom bar). The day-of steps (On my way,
 * Set-up done, Packed down) are enabled only on the event date (AC-V6, AC-V10).
 */
export function nextStep(o: VendorOrder, viewer: Actor, today: string): NextStep {
  const none = (note: string): NextStep => ({ action: null, label: '', enabled: false, note })
  if (viewer === 'owner') {
    return canAct(o, 'approve-access', 'owner')
      ? { action: 'approve-access', label: 'Approve visit', enabled: true, secondary: { action: 'decline-access', label: 'Decline' }, note: 'The vendor sees your answer at once.' }
      : none('')
  }
  if (viewer === 'renter') {
    return canAct(o, 'accept-price', 'renter')
      ? { action: 'accept-price', label: 'Accept price', enabled: true, secondary: { action: 'decline-price', label: 'No thanks' }, note: '' }
      : none('')
  }
  const dayOf = (action: VendorAction, label: string, note: string): NextStep => {
    if (o.date === today) return { action, label, enabled: true, note }
    if (o.date > today) return { action, label: `Starts ${shortDay(o.date)} · arrive ${o.timeline.vendorArrive}`, enabled: false, reason: 'before-event', note: 'Day-of steps open on the event date.' }
    return { action, label, enabled: false, reason: 'after-event', note: 'The event date has passed. Masa7a support can close this order.' }
  }
  switch (o.status) {
    case 'requested':
      return { action: 'accept', label: 'Accept order', enabled: true, secondary: { action: 'decline', label: 'Decline' }, note: 'Accepting sends the visit to the host for approval.' }
    case 'quote-needed':
      return { action: 'send-price', label: 'Send price', enabled: true, secondary: { action: 'decline', label: 'Decline' }, note: 'The renter sees your price with Masa7a’s 20% added.' }
    case 'quoted':
      return none('Waiting for the renter to accept your price.')
    case 'accepted': {
      if (o.ownerAccess !== 'changed' || !o.suggestedArrive) return none('Waiting for the host to approve your arrival.')
      const t = o.suggestedArrive
      return { action: 'accept-time', label: `Accept ${t}`, enabled: true, secondary: { action: 'decline-time', label: `Can’t make ${t}` }, note: `You’d arrive at ${t} instead of ${o.timeline.vendorArrive}.` }
    }
    case 'access-approved':
      return dayOf('on-my-way', 'On my way', 'The renter and the host see that you’re on the way.')
    case 'on-the-way':
      return dayOf('set-up-done', 'Set-up done · send photo', 'A photo of the finished set-up goes to the renter and the host.')
    case 'set-up':
      return dayOf('packed-down', 'Packed down', 'Mark this once everything is out of the space.')
    case 'completed':
    case 'paid-out':
      return none('Masa7a pays your full price one working day after the event.')
    case 'declined':
    case 'cancelled':
      return none(o.declineReason ? `Reason: ${o.declineReason}` : '')
    case 'issue-reported':
      return none('Masa7a support will call you about the issue.')
  }
}

/** Hours left to answer a new order (24 h from when it reached the vendor); 0 or less is overdue. */
export function answerHoursLeft(o: Pick<VendorOrder, 'history'>, now: Date = new Date()): number {
  const last = o.history[o.history.length - 1]?.at
  if (!last) return 24
  return Math.ceil((new Date(last).getTime() + 24 * 3600e3 - now.getTime()) / 3600e3)
}

/** 'HH:MM' of an ISO time, in the phone's own time zone. */
export function hhmm(iso: string): string {
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Which Orders segment an order sits in for the vendor. */
export function vendorSegment(o: VendorOrder): 'new' | 'upcoming' | 'past' {
  if (o.status === 'requested' || o.status === 'quote-needed' || (o.status === 'accepted' && o.ownerAccess === 'changed')) return 'new'
  if (['quoted', 'accepted', 'access-approved', 'on-the-way', 'set-up'].includes(o.status)) return 'upcoming'
  return 'past'
}

/** Short occasion label for rows ("Year-end celebration"). */
export const occasionLabel = (o: Pick<VendorOrder, 'occasion'>) => (o.occasion ? OCCASIONS[o.occasion].label : 'Event')

/** Where a sample set-up photo comes from (a concept image of the space set up; no people). */
export const SAMPLE_SETUP_PHOTO = './previews/corniche-rooftop-product-launch-2.jpg'
