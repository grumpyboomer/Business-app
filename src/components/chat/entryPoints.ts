import { OCCASION_IDS, type OccasionId } from '../../config/occasions'
import { HOST_REQUESTS, HOST_SPACE_ID, type HostRequest } from '../../data/ownerDemo'
import { VENDORS } from '../../data/vendors'
import { DEMO_PEOPLE, DEMO_VIEWERS } from '../../lib/chat/demo'
import { bookingThreadId, ownerVendorThreadId, threadStatusForOrder } from '../../lib/chat/rules'
import type { Participant } from '../../lib/chat/types'
import { toMinutes } from '../../lib/checkout'
import { EXAMPLE_BOOKING, type ConfirmedBooking } from '../../lib/journey'
import type { VendorOrder } from '../../lib/vendorOrders'
import { getInbox, postCard, syncBookings } from './inboxStore'

/**
 * Owner and vendor entry points into Chat (CH-G, 5 Dec 2026, PM-HANDOFF §3.2 and §3.4):
 *
 *   guestThread(r)                    RequestDetail "Message {guest}": the owner ↔ renter thread
 *   orderThreads(order, orders)       VendorOrderDetail "Message": the vendor's host and renter threads
 *   postVisitApproved(order, orders)  approve-access: "Visit approved" card in the owner ↔ vendor thread
 *   postAccessDetails(r, entrance, vendors)  EventDayCard: the 🔑 access card to the renter and every vendor
 *
 * A thread that the seed did not open yet is opened here with the store's own syncBookings(), so
 * ids and opening notes match lib/chat/rules.ts. Call these from event handlers, never while rendering.
 * Everything is fictional demo data and nothing leaves the phone.
 */

/** The vendor's one-tap lines for the host on the event day (moved from the old Message sheet). */
export const VENDOR_DAY_REPLIES = ['I’m 10 minutes away', 'I’m at the gate', 'Set-up is done'] as const

/** Route state a thread screen may read for its composer's quick replies. */
export interface ThreadEntryState {
  quickReplies?: readonly string[]
}

const isOccasion = (x: string): x is OccasionId => (OCCASION_IDS as readonly string[]).includes(x)
const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** The renter as a chat participant: the demo person with that name, or a stable id from the name. */
function renter(name: string): Participant {
  const known = Object.values(DEMO_PEOPLE).find((p) => p.role === 'renter' && p.name === name)
  return known ?? { role: 'renter', id: slug(name), name }
}

/** Who booked `ref`: a request on the host's space, else the demo renter for the main booking. */
function renterOf(ref: string): Participant {
  const r = HOST_REQUESTS.find((x) => x.reference === ref)
  if (r) return renter(r.guest.name)
  if (ref === EXAMPLE_BOOKING.reference) return DEMO_VIEWERS.renter
  return { role: 'renter', id: `renter-${ref.toLowerCase()}`, name: 'The renter' }
}

/** A confirmed booking for threadsForBooking(); only the fields it reads matter. */
function booking(b: Pick<ConfirmedBooking, 'reference' | 'spaceId' | 'date' | 'startTime' | 'unit' | 'quantity' | 'guests' | 'occasion'>): ConfirmedBooking {
  return { ...EXAMPLE_BOOKING, ...b, items: [], confirmedAt: new Date().toISOString(), example: false }
}

const exists = (id: string) => getInbox().threads.some((t) => t.id === id)

/** The owner ↔ renter thread of a booking on the host's space. Opens it if needed; returns its id. */
export function guestThread(r: Pick<HostRequest, 'reference' | 'guest' | 'date' | 'start' | 'unit' | 'quantity' | 'guests' | 'event'>): string {
  const id = bookingThreadId(r.reference, DEMO_VIEWERS.owner.id)
  if (!exists(id)) {
    const b = booking({
      reference: r.reference, spaceId: HOST_SPACE_ID, date: r.date, startTime: r.start, unit: r.unit,
      quantity: r.quantity, guests: r.guests, occasion: isOccasion(r.event) ? r.event : null,
    })
    syncBookings([b], [], renter(r.guest.name))
  }
  return id
}

/** The booking a vendor order belongs to, from the order itself. */
function orderBooking(o: VendorOrder): ConfirmedBooking {
  const start = o.timeline.guestsArrive
  const hours = Math.max(1, Math.round((toMinutes(o.timeline.eventEnds) - toMinutes(start)) / 60))
  return booking({ reference: o.bookingRef, spaceId: o.spaceId, date: o.date, startTime: start, unit: 'hour', quantity: hours, guests: o.guests, occasion: o.occasion })
}

/**
 * The vendor's threads for an order: with the host (only once the vendor has accepted) and with the
 * renter. Opens them if needed.
 */
export function orderThreads(o: VendorOrder, orders: VendorOrder[]): { host: string | null; renter: string } {
  const ov = ownerVendorThreadId(o.bookingRef, o.vendorId)
  const bk = bookingThreadId(o.bookingRef, o.vendorId)
  const status = threadStatusForOrder(o.status)
  const hostOpen = status === 'confirmed' || status === 'done'
  if (!exists(bk) || (hostOpen && !exists(ov))) {
    syncBookings([orderBooking(o)], orders.filter((x) => x.bookingRef === o.bookingRef), renterOf(o.bookingRef))
  }
  return { host: exists(ov) ? ov : null, renter: bk }
}

/** Whether the vendor can message the host about this order (the owner ↔ vendor thread exists once accepted). */
export function canMessageHost(o: VendorOrder): boolean {
  const s = threadStatusForOrder(o.status)
  return s === 'confirmed' || s === 'done'
}

/** approve-access: the owner's approval, as an approved request card in the owner ↔ vendor thread. */
export function postVisitApproved(o: VendorOrder, orders: VendorOrder[]) {
  const { host } = orderThreads(o, orders)
  if (!host) return
  const at = o.suggestedArrive ?? o.timeline.vendorArrive
  postCard(
    host,
    'owner',
    { type: 'changeRequest', title: `Visit approved for ${at}`, detail: `Set-up until ${o.timeline.setupDoneBy}. The vendor sees this at once.`, status: 'approved', decidedAt: new Date().toISOString() },
    undefined,
    { reply: false },
  )
}

/**
 * Opens the owner ↔ vendor thread for a vendor coming to a booking on the host's space without an
 * order of its own (the crew behind an add-on Masa7a brings, lib/owner.ts eventDayPlan).
 */
function crewThread(r: Parameters<typeof guestThread>[0], vendorId: string): string {
  const id = ownerVendorThreadId(r.reference, vendorId)
  if (exists(id)) return id
  const b = booking({
    reference: r.reference, spaceId: HOST_SPACE_ID, date: r.date, startTime: r.start, unit: r.unit,
    quantity: r.quantity, guests: r.guests, occasion: isOccasion(r.event) ? r.event : null,
  })
  const crew = {
    id: `VO-${r.reference.replace('MS7-', '')}-${vendorId}`, bookingRef: r.reference, spaceId: HOST_SPACE_ID, vendorId,
    occasion: b.occasion, date: r.date, guests: r.guests, lines: [], brief: [], status: 'accepted', ownerAccess: 'approved', history: [],
    timeline: { vendorArrive: r.start, setupDoneBy: r.start, guestsArrive: r.start, eventEnds: r.start, packDownBy: r.start },
  } satisfies VendorOrder
  syncBookings([b], [crew], renter(r.guest.name))
  return id
}

/**
 * EventDayCard "Send access details": a 🔑 access card in the owner ↔ renter thread and in the
 * owner ↔ vendor thread of every vendor coming (`vendors`: their names, from eventDayPlan).
 * Returns how many threads got it.
 */
export function postAccessDetails(r: Parameters<typeof guestThread>[0], entrance: string, vendors: readonly string[] = []): number {
  const ids = new Set([guestThread(r)])
  for (const name of vendors) {
    const v = VENDORS.find((x) => x.name === name)
    if (v) ids.add(crewThread(r, v.id))
  }
  for (const t of getInbox().threads) {
    if (t.kind === 'ownerVendor' && t.context.bookingRef === r.reference && t.participants.some((p) => p.id === DEMO_VIEWERS.owner.id)) ids.add(t.id)
  }
  const host = DEMO_VIEWERS.owner.name.split(' ')[0]
  for (const id of ids) {
    postCard(id, 'owner', { type: 'access', title: 'Access details', detail: `${entrance} · On-site contact: ${host}` }, 'Here are the access details for the day.')
  }
  return ids.size
}
