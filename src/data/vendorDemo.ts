import { fromMinutes } from '../lib/checkout'
import type { VendorOrder, VendorOrderStatus } from '../lib/vendorOrders'

/**
 * The demo vendor's live orders (Dana Print House, fictional), dated relative to `today` so the
 * expo demo always has something to answer and a job on the day (04 Vendor PM-HANDOFF §3 V1):
 *
 *   VO-3101-1  today+3  Needs your answer   (product launch, Corniche View Rooftop: the host's space)
 *   VO-3102-1  today+1  Send a price        (custom backdrop print, King Fahd Road Office Floor)
 *   VO-3103-1  today+3  New time suggested  (the host asks for 30 min later)
 *   VO-3104-1  today    Scheduled           (today's job, arrival about 2 h after the demo opens)
 *   VO-3090-1  today−1  Done                (payout pending, so Earnings is not empty)
 *
 * Built at reset time (journey `reset`) as well as at first load, never cached across days.
 * Companies named in the briefs are invented: Bright Lane Studio, Gulf Sketch Academy, Tamr Data Labs.
 */

/** Today as 'YYYY-MM-DD' on the phone's own clock. */
export function localToday(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

/** 'YYYY-MM-DD' plus n days. */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

const HALF_HOUR = 30 * 60 * 1000
const HOUR = 60 * 60 * 1000
const clampMin = (m: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, m))

/**
 * Arrival for today's job: about two hours after `now`, on :00 or :30, between 08:00 and 20:00.
 * Rounded down to the half hour first, so a reset in the same half hour gives the same orders.
 */
export function todayJobArrival(now: Date = new Date()): string {
  const mins = now.getHours() * 60 + now.getMinutes()
  const anchor = Math.floor(mins / 30) * 30
  return fromMinutes(clampMin(anchor + 120, 8 * 60, 20 * 60))
}

/** A timeline from an arrival: set-up done, guests in, event ends and packed down (kept before midnight). */
function timelineFrom(arrive: string, setupMin: number, guestsAfterMin: number, eventMin: number, packMin = 15) {
  const [h, m] = arrive.split(':').map(Number)
  const a = h * 60 + m
  const guests = a + guestsAfterMin
  const ends = Math.min(guests + eventMin, 23 * 60 + 30)
  return {
    vendorArrive: arrive,
    setupDoneBy: fromMinutes(a + setupMin),
    guestsArrive: fromMinutes(guests),
    eventEnds: fromMinutes(ends),
    packDownBy: fromMinutes(Math.min(ends + packMin, 23 * 60 + 59)),
  }
}

export function demoVendorOrders(today: string, now: Date = new Date()): VendorOrder[] {
  // Every "ago" time hangs off the same half-hour anchor, so two builds in one half hour are equal.
  const anchor = new Date(Math.floor(now.getTime() / HALF_HOUR) * HALF_HOUR)
  const ago = (hours: number) => new Date(anchor.getTime() - hours * HOUR).toISOString()
  const dayAt = (date: string, utcTime: string) => `${date}T${utcTime}:00.000Z`
  const h = (at: string, status: VendorOrderStatus, by: VendorOrder['history'][number]['by']) => ({ at, status, by })

  const yesterday = addDays(today, -1)
  const arrive = todayJobArrival(now)

  return [
    {
      id: 'VO-3101-1', bookingRef: 'MS7-3101', spaceId: 'corniche-rooftop', vendorId: 'dana-print', occasion: 'product-launch', date: addDays(today, 3), guests: 60,
      lines: [
        { itemId: 'name-badges', label: 'Printed name badges · 60 people', qty: 60, vendorCost: 360 },
        { itemId: 'welcome-signage', label: 'Welcome signage × 2', qty: 2, vendorCost: 360 },
      ],
      brief: [
        { label: 'Name on the signs', value: 'Bright Lane Studio' },
        { label: 'Logo file', value: 'bright-lane-logo.svg' },
      ],
      status: 'requested',
      timeline: timelineFrom('14:30', 15, 90, 240),
      ownerAccess: 'pending',
      history: [h(ago(3), 'requested', 'renter')],
    },
    {
      id: 'VO-3102-1', bookingRef: 'MS7-3102', spaceId: 'khobar-office-floor', vendorId: 'dana-print', occasion: 'workshop', date: addDays(today, 1), guests: 30,
      lines: [{ itemId: null, label: 'Custom stage backdrop print · 3 × 2 m', qty: 1, vendorCost: null }],
      brief: [
        { label: 'Name on the signs', value: 'Gulf Sketch Academy' },
        { label: 'Logo file', value: 'gulf-sketch-logo.pdf' },
      ],
      status: 'quote-needed',
      timeline: timelineFrom('08:00', 30, 60, 240, 20),
      ownerAccess: 'pending',
      history: [h(ago(5), 'quote-needed', 'renter')],
    },
    {
      id: 'VO-3103-1', bookingRef: 'MS7-3103', spaceId: 'corniche-rooftop', vendorId: 'dana-print', occasion: 'conference', date: addDays(today, 3), guests: 80,
      lines: [
        { itemId: 'name-badges', label: 'Printed name badges · 80 people', qty: 80, vendorCost: 480 },
        { itemId: 'roll-up-banner', label: 'Roll-up banner × 2', qty: 2, vendorCost: 520 },
      ],
      brief: [{ label: 'Name on the signs', value: 'Tamr Data Labs' }],
      status: 'accepted',
      timeline: timelineFrom('09:00', 20, 60, 300),
      suggestedArrive: '09:30',
      ownerAccess: 'changed',
      ownerNote: 'The service lift is booked until 09:30.',
      history: [h(ago(26), 'requested', 'renter'), h(ago(25), 'accepted', 'vendor'), h(ago(2), 'accepted', 'owner')],
    },
    {
      id: 'VO-3104-1', bookingRef: 'MS7-3104', spaceId: 'khobar-office-floor', vendorId: 'dana-print', occasion: 'workshop', date: today, guests: 24,
      lines: [
        { itemId: 'agenda-cards', label: 'Printed agenda cards · 24 people', qty: 24, vendorCost: 96 },
        { itemId: 'roll-up-banner', label: 'Roll-up banner × 1', qty: 1, vendorCost: 260 },
      ],
      brief: [{ label: 'Name on the signs', value: 'Gulf Sketch Academy · Sketching for teams' }],
      status: 'access-approved',
      timeline: timelineFrom(arrive, 20, 60, 180),
      ownerAccess: 'approved',
      history: [h(ago(96), 'requested', 'renter'), h(ago(95), 'accepted', 'vendor'), h(ago(90), 'access-approved', 'owner')],
    },
    {
      id: 'VO-3090-1', bookingRef: 'MS7-3090', spaceId: 'rakah-warehouse', vendorId: 'dana-print', occasion: 'business-meeting', date: yesterday, guests: 40,
      lines: [
        { itemId: 'agenda-cards', label: 'Printed agenda cards · 40 people', qty: 40, vendorCost: 160 },
        { itemId: 'welcome-signage', label: 'Welcome signage × 1', qty: 1, vendorCost: 180 },
      ],
      brief: [{ label: 'Name on the signs', value: 'Tamr Data Labs · Quarterly review' }],
      status: 'completed',
      timeline: { vendorArrive: '12:30', setupDoneBy: '12:45', guestsArrive: '13:30', eventEnds: '18:30', packDownBy: '18:45' },
      ownerAccess: 'approved',
      proofPhoto: './spaces/rakah-warehouse/empty-2.jpg',
      history: [
        h(dayAt(addDays(today, -6), '07:00'), 'requested', 'renter'),
        h(dayAt(addDays(today, -6), '08:00'), 'access-approved', 'vendor'),
        h(dayAt(yesterday, '09:30'), 'on-the-way', 'vendor'),
        h(dayAt(yesterday, '09:50'), 'set-up', 'vendor'),
        h(dayAt(yesterday, '15:45'), 'completed', 'vendor'),
      ],
    },
  ]
}
