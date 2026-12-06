import { describe, expect, it } from 'vitest'
import { SPACE_RULES } from '../data/spaceRules'
import { statusEmoji } from './emoji'
import { EXAMPLE_BOOKING, INITIAL_JOURNEY, journeyReducer } from './journey'
import {
  applyVendorAction,
  canAct,
  orderRenterTotal,
  orderVendorTotal,
  ordersForBooking,
  payoutDate,
  payoutState,
  CANT_MAKE_TIME,
  VENDOR_ORDER_STATUSES,
  effectiveTimeline,
  nextStep,
  answerHoursLeft,
  statusPill,
  trackerStep,
  undoVendorAction,
  vendorSegment,
  type VendorOrder,
} from './vendorOrders'

/** The vendor order flow (spec 04, N4–N6). */
const rules = SPACE_RULES['corniche-rooftop']
const fresh = () => ordersForBooking({ ...EXAMPLE_BOOKING, reference: 'MS7-9001' }, rules, '2026-12-05T10:00:00.000Z')
const dana = () => fresh().find((o) => o.vendorId === 'dana-print')!
const at = (h: number) => `2026-12-05T${String(h).padStart(2, '0')}:00:00.000Z`

describe('ordersForBooking', () => {
  it('makes one order per vendor, with the brief and the event-day timeline', () => {
    const orders = fresh()
    expect(orders.map((o) => o.vendorId).sort()).toEqual(['dana-print', 'qahwa-cart'])
    const d = dana()
    expect(d.status).toBe('requested')
    expect(d.ownerAccess).toBe('pending')
    expect(d.brief.find((b) => b.label === 'Name on the signs')?.value).toBe('Bright Lane Studio')
    expect(d.timeline.guestsArrive).toBe('17:00')
    expect(d.timeline.vendorArrive < d.timeline.guestsArrive).toBe(true)
  })

  it('pays the vendor its price and charges the renter the price plus 20%', () => {
    const q = fresh().find((o) => o.vendorId === 'qahwa-cart')!
    expect(orderVendorTotal(q)).toBe(40 * 18)
    expect(orderRenterTotal(q)).toBe(864)
  })
})

describe('order status machine', () => {
  it('AC15: accept moves a new order to Upcoming, waiting for the owner', () => {
    const o = applyVendorAction(dana(), 'accept', { by: 'vendor', at: at(10) })
    expect(o.status).toBe('accepted')
    expect(vendorSegment(o)).toBe('upcoming')
    expect(statusPill(o, 'owner').label).toBe('Needs your answer')
    expect(statusPill(o, 'renter').label).toBe('Waiting for the host')
  })

  it('AC15: a space that auto-approves verified vendors schedules the visit at once', () => {
    const o = applyVendorAction(dana(), 'accept', { by: 'vendor', at: at(10), autoApprove: true })
    expect(o.status).toBe('access-approved')
  })

  it('AC16: a vendor price reaches the renter with the margin added', () => {
    const quote: VendorOrder = { ...dana(), status: 'quote-needed', lines: [{ itemId: 'highlights-reel', label: 'Highlights reel', qty: 1, vendorCost: null }] }
    const o = applyVendorAction(quote, 'send-price', { by: 'vendor', at: at(10), price: 2400 })
    expect(o.status).toBe('quoted')
    expect(orderRenterTotal(o)).toBe(2880)
    expect(statusPill(o, 'renter').label).toBe('Price ready')
    expect(applyVendorAction(o, 'accept-price', { by: 'renter', at: at(11) }).status).toBe('accepted')
  })

  it('AC17: on my way, set up (with photo), packed down', () => {
    let o = applyVendorAction(dana(), 'accept', { by: 'vendor', at: at(10), autoApprove: true })
    o = applyVendorAction(o, 'on-my-way', { by: 'vendor', at: at(14) })
    expect(o.status).toBe('on-the-way')
    o = applyVendorAction(o, 'set-up-done', { by: 'vendor', at: at(15), photo: 'x.jpg' })
    expect(o.status).toBe('set-up')
    expect(o.proofPhoto).toBe('x.jpg')
    o = applyVendorAction(o, 'packed-down', { by: 'vendor', at: at(22) })
    expect(o.status).toBe('completed')
    expect(o.history.map((h) => h.status)).toEqual(['requested', 'access-approved', 'on-the-way', 'set-up', 'completed'])
  })

  it('AC18: a completed order is paid one working day later (Friday and Saturday skipped)', () => {
    expect(payoutDate('2026-12-17')).toBe('2026-12-20') // Thursday → Sunday
    let o = applyVendorAction(dana(), 'accept', { by: 'vendor', at: at(10), autoApprove: true })
    for (const a of ['on-my-way', 'set-up-done', 'packed-down'] as const) o = applyVendorAction(o, a, { by: 'vendor', at: '2026-12-17T20:00:00.000Z' })
    expect(payoutState(o, '2026-12-18')).toEqual({ kind: 'pending', on: '2026-12-20' })
    expect(payoutState(o, '2026-12-21').kind).toBe('paid')
  })

  it('AC22: the owner approves the visit', () => {
    const o = applyVendorAction(dana(), 'accept', { by: 'vendor', at: at(10) })
    expect(canAct(o, 'approve-access', 'owner')).toBe(true)
    expect(canAct(o, 'approve-access', 'vendor')).toBe(false)
    const ok = applyVendorAction(o, 'approve-access', { by: 'owner', at: at(11) })
    expect(ok.status).toBe('access-approved')
    expect(statusPill(ok, 'vendor').label).toBe(`Scheduled · arrives ${ok.timeline.vendorArrive}`)
  })

  it('AC23: a suggested time must be accepted by the vendor before the visit is scheduled', () => {
    let o = applyVendorAction(dana(), 'accept', { by: 'vendor', at: at(10) })
    o = applyVendorAction(o, 'suggest-time', { by: 'owner', at: at(11), arrive: '15:30' })
    expect(o.status).toBe('accepted')
    expect(vendorSegment(o)).toBe('new')
    expect(canAct(o, 'on-my-way', 'vendor')).toBe(false)
    o = applyVendorAction(o, 'accept-time', { by: 'vendor', at: at(12) })
    expect(o.status).toBe('access-approved')
    expect(o.timeline.vendorArrive).toBe('15:30')
  })

  it('refuses actions out of turn and undoes the last one', () => {
    const d = dana()
    expect(applyVendorAction(d, 'set-up-done', { by: 'vendor', at: at(10) })).toBe(d)
    expect(applyVendorAction(d, 'accept', { by: 'owner', at: at(10) })).toBe(d)
    const o = applyVendorAction(d, 'decline', { by: 'vendor', at: at(10), reason: 'Too far' })
    expect(o.status).toBe('declined')
    expect(undoVendorAction(o)).toEqual(d)
  })
})

describe('journey reducer', () => {
  it('auto-approval follows the space rules the owner set', () => {
    const order = { ...dana(), id: 'VO-9001-1' }
    const s0 = { ...INITIAL_JOURNEY, vendor: { ...INITIAL_JOURNEY.vendor, orders: [order] } }
    const s1 = journeyReducer(s0, { type: 'editSpaceRules', spaceId: 'corniche-rooftop', patch: { vendorApproval: 'auto-for-verified' } })
    const s2 = journeyReducer(s1, { type: 'vendorAction', orderId: 'VO-9001-1', action: 'accept', ctx: { by: 'vendor', at: at(10) } })
    expect(s2.vendor.orders[0].status).toBe('access-approved')
    const s3 = journeyReducer(s2, { type: 'vendorUndo', orderId: 'VO-9001-1' })
    expect(s3.vendor.orders[0].status).toBe('requested')
  })

  it('reset brings back the seeded vendor orders', () => {
    const s = journeyReducer({ ...INITIAL_JOURNEY, vendor: { orders: [], catalogue: { x: { active: false } }, ruleEdits: {}, paused: true } }, { type: 'reset' })
    expect(s.vendor.orders.map((o) => o.id)).toEqual(INITIAL_JOURNEY.vendor.orders.map((o) => o.id))
    expect(s.vendor.catalogue).toEqual({})
    expect(s.vendor.paused).toBe(false)
  })
})

describe('status model, tracker and next step (04 Vendor V2)', () => {
  const as = (status: VendorOrder['status'], extra: Partial<VendorOrder> = {}): VendorOrder => ({ ...dana(), status, ...extra })
  const vendorView = VENDOR_ORDER_STATUSES.map((s) => (s === 'accepted' ? as(s, { ownerAccess: 'changed', suggestedArrive: '15:30' }) : as(s)))

  it('AC-V4: every status reads differently for the vendor, with its own emoji (none for declined and cancelled)', () => {
    const pills = vendorView.map((o) => statusPill(o, 'vendor'))
    expect(new Set(pills.map((p) => p.label)).size).toBe(12)
    const emoji = pills.map((p) => p.emoji).filter(Boolean)
    expect(emoji).toHaveLength(10)
    expect(new Set(emoji).size).toBe(10)
    expect(statusPill(as('declined'), 'vendor').emoji).toBeUndefined()
    expect(statusPill(as('cancelled'), 'vendor').emoji).toBeUndefined()
  })

  it('scheduled no longer uses the action tone, and lib/emoji.ts picks the emoji', () => {
    expect(statusPill(as('access-approved'), 'vendor')).toMatchObject({ tone: 'info', emoji: '📅' })
    expect(statusPill(as('quote-needed'), 'vendor')).toMatchObject({ label: 'Send a price', tone: 'action', emoji: '✏️' })
    expect(statusPill(as('set-up'), 'vendor')).toMatchObject({ label: 'Set up · photo sent', emoji: '🚧' })
    expect(statusPill(as('completed'), 'vendor').emoji).toBe('🏁')
    expect(statusPill(as('requested'), 'vendor')).toMatchObject({ label: 'Needs your answer', emoji: '🔔' })
  })

  it('the owner never sees "Paid", the renter waits "to confirm", and waiting is for the host', () => {
    for (const o of vendorView) expect(statusPill(o, 'owner').label).not.toMatch(/paid/i)
    expect(statusPill(as('paid-out'), 'owner').label).toBe('Done')
    expect(statusPill(as('paid-out'), 'vendor').label).toBe('Paid')
    expect(statusPill(as('requested'), 'renter')).toMatchObject({ label: 'Waiting to confirm', emoji: '⏳' })
    expect(statusPill(as('accepted'), 'vendor').label).toBe('Waiting for the host')
  })

  it('the shared StatusPill word gives the same emoji for every viewer', () => {
    for (const o of vendorView)
      for (const v of ['vendor', 'renter', 'owner'] as const) {
        const p = statusPill(o, v)
        expect(statusEmoji(p.status)).toBe(p.emoji)
      }
  })

  it('trackerStep counts the five steps', () => {
    expect(['requested', 'accepted', 'access-approved', 'on-the-way', 'set-up', 'completed', 'paid-out'].map((s) => trackerStep(as(s as VendorOrder['status'])))).toEqual([0, 1, 2, 3, 4, 5, 5])
  })

  it('AC-V6: day-of steps are enabled only on the event date', () => {
    const o = as('access-approved', { date: '2026-12-08', timeline: { ...dana().timeline, vendorArrive: '14:30' } })
    const before = nextStep(o, 'vendor', '2026-12-05')
    expect(before).toMatchObject({ action: 'on-my-way', enabled: false, reason: 'before-event', label: 'Starts Tue 8 Dec · arrive 14:30' })
    expect(nextStep(o, 'vendor', '2026-12-08')).toMatchObject({ action: 'on-my-way', label: 'On my way', enabled: true })
    expect(nextStep(as('on-the-way', { date: '2026-12-08' }), 'vendor', '2026-12-07').enabled).toBe(false)
    expect(nextStep(as('set-up', { date: '2026-12-08' }), 'vendor', '2026-12-08')).toMatchObject({ action: 'packed-down', enabled: true })
    expect(nextStep(as('requested'), 'vendor', '2026-12-05')).toMatchObject({ action: 'accept', secondary: { action: 'decline' } })
    expect(nextStep(as('quoted'), 'vendor', '2026-12-05').action).toBeNull()
  })

  it('a suggested time offers Accept and Can\u2019t make, never a dead end (AC-V11)', () => {
    const o = as('accepted', { ownerAccess: 'changed', suggestedArrive: '15:30' })
    expect(nextStep(o, 'vendor', '2026-12-05')).toMatchObject({ action: 'accept-time', label: 'Accept 15:30', secondary: { action: 'decline-time' } })
  })

  it('AC-V7: decline-time only for the vendor, only while the new time is pending', () => {
    let o = applyVendorAction(dana(), 'accept', { by: 'vendor', at: at(10) })
    expect(canAct(o, 'decline-time', 'vendor')).toBe(false)
    o = applyVendorAction(o, 'suggest-time', { by: 'owner', at: at(11), arrive: '15:30' })
    expect(canAct(o, 'decline-time', 'owner')).toBe(false)
    expect(canAct(o, 'decline-time', 'renter')).toBe(false)
    const d = applyVendorAction(o, 'decline-time', { by: 'vendor', at: at(12) })
    expect(d.status).toBe('declined')
    expect(d.declineReason).toBe(CANT_MAKE_TIME)
    expect(statusPill(d, 'renter').label).toBe('Declined')
    expect(statusPill(d, 'owner').label).toBe('Declined')
    expect(undoVendorAction(d).status).toBe('accepted')
  })

  it('AC-V5: with a suggested time, set-up is never before the new arrival', () => {
    const base = dana()
    const o = { ...base, ownerAccess: 'changed' as const, suggestedArrive: '16:30' }
    const t = effectiveTimeline(o)
    expect(t.vendorArrive).toBe('16:30')
    expect(t.setupDoneBy >= '16:30').toBe(true)
    expect(effectiveTimeline(base)).toBe(base.timeline)
    const accepted = applyVendorAction({ ...o, status: 'accepted' }, 'accept-time', { by: 'vendor', at: at(12) })
    expect(accepted.timeline).toEqual(t)
  })

  it('answer countdown: 24 h from when the order arrived', () => {
    const o = { history: [{ at: '2026-12-05T06:00:00.000Z', status: 'requested' as const, by: 'renter' as const }] }
    expect(answerHoursLeft(o, new Date('2026-12-05T09:00:00.000Z'))).toBe(21)
    expect(answerHoursLeft(o, new Date('2026-12-06T07:00:00.000Z'))).toBeLessThanOrEqual(0)
  })
})
