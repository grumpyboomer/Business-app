import { describe, expect, it } from 'vitest'
import { EXAMPLE_BOOKING, initialVendor } from '../journey'
import { DEMO_PEOPLE, DEMO_VIEWERS, seedInbox } from './demo'
import { scriptedReplies } from './demoReplies'
import {
  MASK_TOKEN,
  bookingThreadId,
  hostThreadId,
  hoursLeft,
  inboxSections,
  maskContacts,
  matchesFilter,
  masksContacts,
  ownerVendorThreadId,
  replyDeadline,
  splitMasked,
  threadsForBooking,
  unreadCount,
  unreadTotal,
} from './rules'
import type { Message, Thread } from './types'

const NOW = new Date('2026-12-09T09:00:00.000Z')
const ORDERS = initialVendor('2026-12-09', NOW).orders
const seed = () => seedInbox(ORDERS, NOW)

describe('maskContacts', () => {
  it.each([
    ['Call me on 0551234567 tonight', 'Call me on ⟦hidden⟧ tonight'],
    ['Call 055 123 4567', 'Call ⟦hidden⟧'],
    ['+966 55 123 4567 is my number', '⟦hidden⟧ is my number'],
    ['966551234567', '⟦hidden⟧'],
    ['00966-55-123-4567', '⟦hidden⟧'],
    ['رقمي ٠٥٥١٢٣٤٥٦٧', 'رقمي ⟦hidden⟧'],
    ['رقمي ۰۵۵۱۲۳۴۵۶۷', 'رقمي ⟦hidden⟧'],
    ['Mail sara.o@gmail.com please', 'Mail ⟦hidden⟧ please'],
    ['Mail sara＠gmail.com', 'Mail ⟦hidden⟧'],
    ['See https://example.com/menu?x=1 for more', 'See ⟦hidden⟧ for more'],
    ['www.majed-events.sa', '⟦hidden⟧'],
    ['Text me on wa.me/966551234567', 'Text me on ⟦hidden⟧'],
    ['Follow @dana.print', 'Follow ⟦hidden⟧'],
    ['Follow ＠dana_print on Instagram', 'Follow ⟦hidden⟧ on Instagram'],
  ])('hides %s', (input, expected) => {
    const r = maskContacts(input)
    expect(r.text).toBe(expected)
    expect(r.masked).toBe(1)
  })

  it('counts each hidden detail', () => {
    const r = maskContacts('0551234567 or sara@x.com or @sara')
    expect(r.masked).toBe(3)
    expect(r.text).toBe(`${MASK_TOKEN} or ${MASK_TOKEN} or ${MASK_TOKEN}`)
  })

  it.each([
    'Booking MS7-2048 on Thu 17 Dec, 17:00–22:00',
    'Total SAR 1,600 for 80 name badges',
    'On 2026-12-26 we are 30 guests',
    'Use Gate B. The lift opens at 3 pm.',
    'نحن ٣٠ ضيفًا يوم ٢٦ ديسمبر',
  ])('leaves ordinary text alone: %s', (input) => {
    expect(maskContacts(input)).toEqual({ text: input, masked: 0 })
  })

  it('splits masked text into parts for chips', () => {
    expect(splitMasked(`Call me on ${MASK_TOKEN} today`)).toEqual([
      { type: 'text', value: 'Call me on ' },
      { type: 'hidden', value: '' },
      { type: 'text', value: ' today' },
    ])
  })
})

describe('threadsForBooking', () => {
  const threads = threadsForBooking(EXAMPLE_BOOKING, ORDERS, DEMO_PEOPLE.sara)
  const ids = threads.map((t) => t.id)

  it('opens renter ↔ host, renter ↔ each vendor and owner ↔ each vendor who accepted', () => {
    expect(ids).toContain(bookingThreadId('MS7-2048', 'majed-alqahtani'))
    expect(ids).toContain(bookingThreadId('MS7-2048', 'dana-print'))
    expect(ids).toContain(bookingThreadId('MS7-2048', 'qahwa-cart'))
    expect(ids).toContain(ownerVendorThreadId('MS7-2048', 'dana-print'))
    expect(hostThreadId(EXAMPLE_BOOKING)).toBe('bk-MS7-2048-majed-alqahtani')
  })

  it('is always 1-to-1 with two different roles, and the renter never sees owner ↔ vendor', () => {
    for (const t of threads) {
      expect(t.participants).toHaveLength(2)
      expect(t.participants[0].role).not.toBe(t.participants[1].role)
      if (t.kind === 'ownerVendor') expect(t.participants.some((p) => p.role === 'renter')).toBe(false)
    }
  })

  it('carries the booking context and closes 7 days after the event', () => {
    const host = threads.find((t) => t.id === 'bk-MS7-2048-majed-alqahtani')!
    expect(host.context).toMatchObject({ bookingRef: 'MS7-2048', date: '2026-12-17', startTime: '17:00', endTime: '22:00', guests: 40 })
    expect(host.closesAt).toBe('2026-12-24')
    expect(host.status).toBe('confirmed')
    expect(masksContacts(host)).toBe(false)
  })

  it('marks a vendor still waiting to confirm as requested, with no owner ↔ vendor thread yet', () => {
    const waiting = ORDERS.filter((o) => o.bookingRef === 'MS7-2048').map((o) => ({ ...o, status: 'requested' as const }))
    const t = threadsForBooking(EXAMPLE_BOOKING, waiting, DEMO_PEOPLE.sara)
    expect(t.filter((x) => x.participants.some((p) => p.role === 'vendor')).every((x) => x.status === 'requested')).toBe(true)
    expect(t.some((x) => x.kind === 'ownerVendor')).toBe(false)
  })
})

describe('demo inbox', () => {
  it('matches the mocks: 3 unread for Sara, 3 for Majed, 2 for Dana', () => {
    const { threads, messages } = seed()
    expect(unreadTotal(threads, messages, DEMO_VIEWERS.renter)).toBe(3)
    expect(unreadTotal(threads, messages, DEMO_VIEWERS.owner)).toBe(3)
    expect(unreadTotal(threads, messages, DEMO_VIEWERS.vendor)).toBe(2)
  })

  it('never shows a contact detail in a question', () => {
    const { threads, messages } = seed()
    const yousef = messages.filter((m) => m.threadId === 'enq-beach-villa-1' && m.from === 'owner' && m.text)
    expect(yousef[0].text).toContain(MASK_TOKEN)
    expect(yousef[0].masked).toBe(1)
    for (const m of messages) {
      const t = threads.find((x) => x.id === m.threadId)!
      if (masksContacts(t) && m.text) expect(maskContacts(m.text).masked).toBe(0)
    }
  })

  it('groups the renter inbox by booking, then questions', () => {
    const { threads, messages } = seed()
    const s = inboxSections(threads, messages, DEMO_VIEWERS.renter)
    expect(s.map((x) => x.title)).toEqual(['Thu 17 Dec · MS7-2048', 'Questions · not booked'])
    expect(s[0].ids[0]).toBe('bk-MS7-2048-majed-alqahtani')
    expect(s[0].ids).not.toContain('ov-MS7-2048-dana-print')
    expect(s[1].ids).toEqual(['enq-beach-villa-1'])
  })

  it('puts what needs an answer first for the owner and the vendor', () => {
    const { threads, messages } = seed()
    const owner = inboxSections(threads, messages, DEMO_VIEWERS.owner)
    expect(owner.map((x) => x.title)).toEqual(['Needs your reply', 'Bookings'])
    expect(owner[0].ids.sort()).toEqual(['enq-corniche-rooftop-1', 'ov-MS7-2048-dana-print'])
    expect(owner.flatMap((x) => x.ids)).not.toContain('enq-beach-villa-1')

    const vendor = inboxSections(threads, messages, DEMO_VIEWERS.vendor)
    expect(vendor.map((x) => x.title)).toEqual(['Needs your reply', 'Orders'])
    expect(vendor[0].ids.sort()).toEqual(['enq-dana-print-1', 'ov-MS7-3103-dana-print'])
  })

  it('filters by chip', () => {
    const { threads, messages } = seed()
    const mine = threads.filter((t) => t.participants.some((p) => p.id === 'majed-alqahtani'))
    const pick = (f: Parameters<typeof matchesFilter>[1]) => mine.filter((t) => matchesFilter(t, f, messages, 'owner')).map((t) => t.id)
    expect(pick('questions')).toEqual(['enq-corniche-rooftop-1'])
    expect(pick('vendors').every((id) => id.startsWith('ov-'))).toBe(true)
    expect(pick('unread').sort()).toEqual(['enq-corniche-rooftop-1', 'ov-MS7-2048-dana-print'])
  })
})

describe('unread and the reply clock', () => {
  const t: Thread = {
    id: 'enq-x-1', kind: 'enquiry',
    participants: [{ role: 'renter', id: 'r', name: 'R' }, { role: 'owner', id: 'o', name: 'O' }],
    context: {}, status: 'question', createdAt: '2026-12-09T08:00:00.000Z', lastReadAt: {},
  }
  const msg = (from: Message['from'], at: string): Message => ({ id: at, threadId: t.id, from, at, kind: from === 'system' ? 'system' : 'text', text: 'x' })
  const msgs = [msg('system', '2026-12-09T08:00:00.000Z'), msg('renter', '2026-12-09T08:01:00.000Z'), msg('renter', '2026-12-09T08:05:00.000Z')]

  it('counts only the other side, after the last read, never system notes', () => {
    expect(unreadCount(t, msgs, 'owner')).toBe(2)
    expect(unreadCount({ ...t, lastReadAt: { owner: '2026-12-09T08:02:00.000Z' } }, msgs, 'owner')).toBe(1)
    expect(unreadCount(t, msgs, 'renter')).toBe(0)
    expect(unreadCount(t, msgs, 'vendor')).toBe(0)
  })

  it('runs 24 h from the first unanswered message and stops once answered', () => {
    const due = replyDeadline(t, msgs, 'owner')
    expect(due).toBe('2026-12-10T08:01:00.000Z')
    expect(hoursLeft(due!, new Date('2026-12-09T09:00:00.000Z'))).toBe(23)
    expect(replyDeadline(t, [...msgs, msg('owner', '2026-12-09T09:00:00.000Z')], 'owner')).toBeNull()
    expect(replyDeadline(t, msgs, 'renter')).toBeNull()
    expect(replyDeadline({ ...t, status: 'closed' }, msgs, 'owner')).toBeNull()
  })
})

describe('scripted replies', () => {
  const { threads } = seed()
  const host = threads.find((t) => t.id === 'bk-MS7-2048-majed-alqahtani')!

  it('the host approves a pending change request', () => {
    const sent: Message = {
      id: 'cr', threadId: host.id, from: 'renter', at: NOW.toISOString(), kind: 'changeRequest',
      card: { type: 'changeRequest', title: 'Early set-up from 3:00 pm', status: 'pending' },
    }
    const r = scriptedReplies(host, sent)
    expect(r[0]).toMatchObject({ from: 'owner', cardUpdate: { messageId: 'cr', patch: { status: 'approved' } } })
    expect(r[1].text).not.toMatch(/!/)
  })

  it('answers from the other side, without exclamation marks', () => {
    for (const t of threads) {
      for (const role of ['renter', 'owner', 'vendor'] as const) {
        if (!t.participants.some((p) => p.role === role)) continue
        const sent: Message = { id: 'x', threadId: t.id, from: role, at: NOW.toISOString(), kind: 'text', text: 'Is parking free?', lang: 'en' }
        const [r] = scriptedReplies(t, sent)
        expect(r.from).not.toBe(role)
        expect(r.text).not.toMatch(/!/)
      }
    }
  })
})
