import { EXAMPLE_BOOKING } from '../journey'
import type { VendorOrder } from '../vendorOrders'
import { bookingThreadId, langOf, maskContacts, openingNote, ownerVendorThreadId, threadsForBooking } from './rules'
import type { ChatCard, ChatRole, Message, Participant, Thread } from './types'

/**
 * The demo inbox (5 Dec 2026), matching the proposal mocks in `Research/Chat benchmark (5 Dec)/shots/proposal`.
 * Every person and business is fictional and already part of the app's demo data.
 *
 * Main story: booking MS7-2048 (year-end celebration, Thu 17 Dec, 40 guests, Corniche View Rooftop),
 * which links all three demo accounts: Sara (renter), Majed (owner) and Dana Print House (vendor).
 *
 * What each account sees on first open:
 * - Sara:  Majed (2 unread) · Dana Print House (proof to check, 1 unread) · Qahwat Al Saha Cart
 *          · a question to Yousef about Beachfront Villa (answered; his number is hidden).
 * - Majed: Needs your reply: Hessa (question, 24 h clock) · Dana Print House (2 unread, set-up)
 *          · Bookings: Sara · Omar.
 * - Dana:  Needs your reply: Faisal (question, quote needed) · Majed about MS7-3103 (new time)
 *          · Orders: Sara (proof sent) · Majed about MS7-2048.
 * Times are relative to `now`, so "Reply within 23 h" reads the same on any day of the expo.
 */

/** Everyone who appears in the demo chats. */
export const DEMO_PEOPLE = {
  sara: { role: 'renter', id: 'sara-alotaibi', name: 'Sara Al-Otaibi' },
  hessa: { role: 'renter', id: 'hessa-alkhaldi', name: 'Hessa Al-Khaldi' },
  faisal: { role: 'renter', id: 'faisal-almutairi', name: 'Faisal Al-Mutairi' },
  omar: { role: 'renter', id: 'omar-alhamdan', name: 'Omar Al-Hamdan' },
  majed: { role: 'owner', id: 'majed-alqahtani', name: 'Majed Al-Qahtani' },
  yousef: { role: 'owner', id: 'yousef-alsubaie', name: 'Yousef Al-Subaie' },
  dana: { role: 'vendor', id: 'dana-print', name: 'Dana Print House' },
  qahwa: { role: 'vendor', id: 'qahwa-cart', name: 'Qahwat Al Saha Cart' },
  nawar: { role: 'vendor', id: 'nawar-flowers', name: 'Nawar Flower Studio' },
} as const satisfies Record<string, Participant>

/** The signed-in person for each demo account (matches journey DEMO_ACCOUNTS). */
export const DEMO_VIEWERS: Record<ChatRole, Participant> = {
  renter: DEMO_PEOPLE.sara,
  owner: DEMO_PEOPLE.majed,
  vendor: DEMO_PEOPLE.dana,
}

export interface InboxData {
  threads: Thread[]
  messages: Message[]
}

/** Builds a message list for one seed; ids are unique within the seed. */
function writer(now: Date) {
  let n = 0
  const minsAgo = (m: number) => new Date(now.getTime() - m * 60_000).toISOString()
  const messages: Message[] = []
  const add = (threadId: string, from: ChatRole | 'system', mins: number, text?: string, card?: ChatCard, mask = false) => {
    const masked = text && mask ? maskContacts(text) : null
    const body = masked ? masked.text : text
    messages.push({
      id: `seed-${++n}`, threadId, from, at: minsAgo(mins),
      kind: from === 'system' ? 'system' : card ? card.type : 'text',
      ...(body !== undefined && { text: body, lang: langOf(body) }),
      ...(masked && masked.masked > 0 && { masked: masked.masked }),
      ...(card && { card }),
    })
  }
  return { add, minsAgo, messages }
}

const P = DEMO_PEOPLE

/**
 * The demo inbox at `now`. `orders` are the journey's vendor orders (journey.vendor.orders):
 * the MS7-2048 threads and Dana's MS7-3103 thread are built from them.
 */
export function seedInbox(orders: VendorOrder[], now: Date = new Date()): InboxData {
  const { add, minsAgo, messages } = writer(now)
  const read = minsAgo(0)
  const threads: Thread[] = []

  // --- MS7-2048: Sara ↔ Majed, Sara ↔ each vendor, Majed ↔ each vendor.
  const booking = threadsForBooking(EXAMPLE_BOOKING, orders, P.sara)
  threads.push(...booking)
  const ref = EXAMPLE_BOOKING.reference
  const host = bookingThreadId(ref, P.majed.id)
  const dana = bookingThreadId(ref, P.dana.id)
  const qahwa = bookingThreadId(ref, P.qahwa.id)
  const ovDana = ownerVendorThreadId(ref, P.dana.id)
  const has = (id: string) => booking.some((t) => t.id === id)
  const setRead = (id: string, reads: Thread['lastReadAt']) => {
    const t = threads.find((x) => x.id === id)
    if (t) t.lastReadAt = reads
  }

  if (has(host)) {
    add(host, 'system', 60 * 24 * 3, openingNote(threads.find((t) => t.id === host)!))
    add(host, 'renter', 70, 'Hi Majed, can our printer and coffee cart start setting up at 3 pm?')
    add(host, 'renter', 69, undefined, {
      type: 'changeRequest', title: 'Early set-up from 3:00 pm', detail: 'A change request on MS7-2048. No extra charge.',
      status: 'approved', decidedAt: minsAgo(40),
    })
    add(host, 'owner', 40, 'Approved. I’ve told Dana Print House too.')
    add(host, 'owner', 38, 'Yes, the lift opens at 3 pm for set-up. Use Gate B, the loading bay.')
    setRead(host, { renter: minsAgo(60), owner: read })
  }
  if (has(dana)) {
    add(dana, 'system', 60 * 24 * 3, openingNote(threads.find((t) => t.id === dana)!))
    add(dana, 'vendor', 125, 'Proof of the welcome sign is ready for you to check. We print tomorrow morning.', {
      type: 'proof', title: 'Welcome sign · proof 1', detail: '120 × 80 cm · from your logo file',
      lines: ['Welcome to', 'Bright Lane Studio', 'Year-end 2026'], status: 'pending',
    })
    setRead(dana, { renter: minsAgo(60 * 24), vendor: read })
  }
  if (has(qahwa)) {
    add(qahwa, 'system', 60 * 24 * 3, openingNote(threads.find((t) => t.id === qahwa)!))
    add(qahwa, 'renter', 60 * 20, 'Could you start serving at 5:30?')
    setRead(qahwa, { renter: read })
  }
  if (has(ovDana)) {
    add(ovDana, 'system', 60 * 24 * 2, 'Visit approved for 3:00 pm')
    add(ovDana, 'vendor', 95, 'Salam Majed, we arrive with a van at 3:15. Which gate is the loading bay?')
    add(ovDana, 'vendor', 94, 'And is there a power socket near the entrance for a lit sign?')
    setRead(ovDana, { vendor: read, owner: minsAgo(60 * 24) })
  }
  // Any other thread the booking opened starts with its opening note, read by both sides.
  for (const t of booking) {
    if (!messages.some((m) => m.threadId === t.id)) {
      add(t.id, 'system', 60 * 24 * 2, openingNote(t))
      t.lastReadAt = { [t.participants[0].role]: read, [t.participants[1].role]: read }
    }
  }

  // --- Sara asked Yousef about Beachfront Villa (case 1). His phone number is hidden until she books.
  const yousef: Thread = {
    id: 'enq-beach-villa-1', kind: 'enquiry', participants: [P.sara, P.yousef],
    context: { spaceId: 'beach-villa', date: '2026-12-26', startTime: '16:00', endTime: '22:00', guests: 30, occasion: 'birthday-party' },
    status: 'question', createdAt: minsAgo(60 * 24 * 4), lastReadAt: { renter: read, owner: read },
  }
  threads.push(yousef)
  add(yousef.id, 'system', 60 * 24 * 4, 'Asked before booking. Nothing is held yet.')
  add(yousef.id, 'renter', 60 * 24 * 4 - 1, 'Can we set up at 2 pm? We want balloons and a flower wall ready by 4. Is the pool area private on 26 Dec?')
  add(yousef.id, 'owner', 60 * 24 * 4 - 26,
    'Hi Sara, yes. 2 pm is fine at no extra cost. The pool area is private for your group. If you need anything, call me on 055 812 4470', undefined, true)
  add(yousef.id, 'owner', 60 * 24 * 4 - 27, undefined, {
    type: 'availability', date: '2026-12-26', free: true,
    detail: 'Send a request when you are ready. Yousef has 24 h to accept, and you pay only then.',
  })

  // --- Hessa asked Majed about the rooftop (owner: Needs your reply, 24 h clock running).
  const hessa: Thread = {
    id: 'enq-corniche-rooftop-1', kind: 'enquiry', participants: [P.hessa, P.majed],
    context: { spaceId: 'corniche-rooftop', date: '2026-12-26', startTime: '16:00', endTime: '22:00', guests: 30, occasion: 'birthday-party' },
    status: 'question', createdAt: minsAgo(56), lastReadAt: { renter: read },
  }
  threads.push(hessa)
  add(hessa.id, 'system', 56, 'Asked before booking. Nothing is held yet.')
  add(hessa.id, 'renter', 55, 'Is the rooftop shaded in the afternoon? We are 30 for a birthday and want to start at 4.')

  // --- Omar, an earlier booking at Majed's rooftop (owner: Bookings).
  const omar: Thread = {
    id: bookingThreadId('MS7-3204', P.majed.id), kind: 'booking', participants: [P.omar, P.majed],
    context: { spaceId: 'corniche-rooftop', bookingRef: 'MS7-3204', date: '2026-12-12', startTime: '17:00', endTime: '23:00', guests: 60, occasion: 'company-gathering' },
    status: 'confirmed', createdAt: minsAgo(60 * 24 * 6), closesAt: '2026-12-19', lastReadAt: { renter: read, owner: read },
  }
  threads.push(omar)
  add(omar.id, 'system', 60 * 24 * 6, openingNote(omar))
  add(omar.id, 'renter', 60 * 24 * 3, 'Can the catering use the service lift from 16:30?')
  add(omar.id, 'owner', 60 * 24 * 3 - 30, 'Yes, the service lift is yours from 16:30. See you on Saturday.')

  // --- Faisal asked Dana for a quote (vendor: Needs your reply).
  const faisal: Thread = {
    id: 'enq-dana-print-1', kind: 'enquiry', participants: [P.faisal, P.dana],
    context: {
      vendorId: 'dana-print', spaceId: 'khobar-office-floor', serviceLabel: 'Roll-up banners and name badges',
      date: '2027-01-02', guests: 80, occasion: 'product-launch',
    },
    status: 'question', createdAt: minsAgo(26), lastReadAt: { renter: read },
  }
  threads.push(faisal)
  add(faisal.id, 'system', 26, 'Asked before booking. Nothing is held yet.')
  add(faisal.id, 'renter', 25, 'Can you print 4 roll-up banners for a launch of 80 people? We would also like 80 name badges.')

  // --- Majed suggested a new time for Dana's MS7-3103 visit (vendor: Needs your reply).
  const o3103 = orders.find((o) => o.id === 'VO-3103-1')
  if (o3103) {
    const t: Thread = {
      id: ownerVendorThreadId(o3103.bookingRef, P.dana.id), kind: 'ownerVendor', participants: [P.majed, P.dana],
      context: {
        spaceId: o3103.spaceId, vendorId: o3103.vendorId, orderId: o3103.id, bookingRef: o3103.bookingRef,
        date: o3103.date, startTime: o3103.timeline.vendorArrive, guests: o3103.guests, occasion: o3103.occasion,
      },
      status: 'confirmed', createdAt: minsAgo(60 * 6), lastReadAt: { owner: read, vendor: minsAgo(60 * 6) },
    }
    threads.push(t)
    const time = o3103.suggestedArrive ?? '09:30'
    add(t.id, 'system', 60 * 6, `Majed suggested ${time} for the visit`)
    add(t.id, 'owner', 60 * 6 - 1, `Could you come at ${time} instead? The lift is booked until then.`)
  }

  return { threads, messages }
}
