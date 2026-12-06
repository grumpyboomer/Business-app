import { endTimeOf } from '../checkout'
import { ownerOfSpace } from '../../data/owners'
import { vendorName } from '../../data/vendors'
import type { ConfirmedBooking } from '../journey'
import type { VendorOrder, VendorOrderStatus } from '../vendorOrders'
import type {
  ChatRole,
  InboxFilter,
  InboxSection,
  Message,
  Participant,
  Thread,
  ThreadStatus,
  Viewer,
} from './types'

/**
 * Chat rules (PM-HANDOFF §2.2, §2.3, §3.3). Pure functions, tested in rules.test.ts.
 *
 *   maskContacts(text)                       hide phones, emails, links and @handles before booking
 *   threadsForBooking(booking, orders)       the threads a confirmed booking opens
 *   unreadCount / unreadTotal                unread messages from the other side
 *   replyDeadline(thread, msgs, viewer)      first unanswered message + 24 h, or null
 *   inboxSections(threads, msgs, viewer)     the grouped inbox list for a role
 *
 * Helpers for the screens: ids (bookingThreadId, hostThreadId, ownerVendorThreadId),
 * otherParty, lastMessage, lastActivity, masksContacts, maskLabel, splitMasked, matchesFilter.
 */

// ---------- Masking ----------

/** Stands in for a hidden contact detail inside Message.text. Draw it as a chip (see splitMasked). */
export const MASK_TOKEN = '⟦hidden⟧'

/**
 * Arabic-Indic (٠–٩), Extended Arabic-Indic (۰–۹) and full-width (０–９) digits become ASCII, and the
 * full-width ＠ becomes @. Every swap is one UTF-16 unit for one, so indexes match the original text.
 */
function normalizeForMatching(text: string): string {
  let out = ''
  for (const ch of text) {
    const c = ch.charCodeAt(0)
    if (c >= 0x0660 && c <= 0x0669) out += String(c - 0x0660)
    else if (c >= 0x06f0 && c <= 0x06f9) out += String(c - 0x06f0)
    else if (c >= 0xff10 && c <= 0xff19) out += String(c - 0xff10)
    else if (c === 0xff20) out += '@'
    else out += ch
  }
  return out
}

const CONTACT_PATTERNS: RegExp[] = [
  // Links with a scheme or www.
  /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi,
  // Emails (before bare domains, so the whole address is one chip).
  /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi,
  // Bare domains and short links: wa.me/…, t.me/…, example.com, shop.sa/…
  /\b(?:[a-z0-9-]+\.)+(?:com|net|org|sa|me|io|co|app|link|ly|gl|info|biz)\b(?:\/[^\s<>"']*)?/gi,
  // @handles (not the middle of an email).
  /(?<![\w@.])@[a-z0-9_.]{2,30}/gi,
  // Phone numbers: 9 or more digits, allowing spaces, dots, dashes and brackets between them.
  // Covers 05x xxx xxxx, +966 5x…, 9665x…, 00966…, 5x… and numbers typed in Arabic-Indic digits.
  /\+?\(?\d(?:[\s.()-]{0,2}\d){8,}/g,
]

/**
 * Replaces Saudi phone numbers (any digits, including Arabic-Indic), emails, URLs, wa.me links and
 * @handles with MASK_TOKEN. Returns the new text and how many details were hidden.
 */
export function maskContacts(text: string): { text: string; masked: number } {
  const norm = normalizeForMatching(text)
  const ranges: [number, number][] = []
  for (const re of CONTACT_PATTERNS) {
    re.lastIndex = 0
    for (const m of norm.matchAll(re)) {
      const start = m.index ?? 0
      ranges.push([start, start + m[0].length])
    }
  }
  if (ranges.length === 0) return { text, masked: 0 }
  ranges.sort((a, b) => a[0] - b[0])
  const merged: [number, number][] = []
  for (const r of ranges) {
    const last = merged[merged.length - 1]
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1])
    else merged.push([r[0], r[1]])
  }
  let out = ''
  let pos = 0
  for (const [s, e] of merged) {
    out += text.slice(pos, s) + MASK_TOKEN
    pos = e
  }
  return { text: out + text.slice(pos), masked: merged.length }
}

/** Contacts stay hidden in questions and until a booking or order is confirmed. */
export function masksContacts(t: Thread): boolean {
  return t.kind === 'enquiry' || t.status === 'question' || t.status === 'requested'
}

/** The chip's words: "hidden until booked" (host) or "hidden until the service is booked" (vendor). */
export function maskLabel(t: Thread): string {
  return t.participants.some((p) => p.role === 'vendor') && t.kind !== 'ownerVendor'
    ? 'hidden until the service is booked'
    : 'hidden until booked'
}

/** Splits a message text into plain parts and hidden-contact chips, for rendering. */
export function splitMasked(text: string): { type: 'text' | 'hidden'; value: string }[] {
  const parts: { type: 'text' | 'hidden'; value: string }[] = []
  text.split(MASK_TOKEN).forEach((value, i) => {
    if (i > 0) parts.push({ type: 'hidden', value: '' })
    if (value) parts.push({ type: 'text', value })
  })
  return parts
}

/** 'ar' when the text has Arabic letters, otherwise 'en' (for the Translate link). */
export function langOf(text: string): 'en' | 'ar' {
  return /[؀-ۿ]/.test(text) ? 'ar' : 'en'
}

// ---------- Ids ----------

export const bookingThreadId = (ref: string, otherId: string) => `bk-${ref}-${otherId}`
export const ownerVendorThreadId = (ref: string, vendorId: string) => `ov-${ref}-${vendorId}`

/** The renter ↔ host thread of a booking, or null if the space has no known owner. */
export function hostThreadId(b: Pick<ConfirmedBooking, 'reference' | 'spaceId'>): string | null {
  const owner = ownerOfSpace(b.spaceId)
  return owner ? bookingThreadId(b.reference, owner.id) : null
}

// ---------- Threads for a booking ----------

const DAY_MS = 24 * 60 * 60 * 1000

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d) + days * DAY_MS)
  return dt.toISOString().slice(0, 10)
}

/** How an order's status shows on its thread. */
export function threadStatusForOrder(status: VendorOrderStatus): ThreadStatus {
  switch (status) {
    case 'requested':
    case 'quote-needed':
    case 'quoted':
      return 'requested'
    case 'completed':
    case 'paid-out':
      return 'done'
    case 'declined':
    case 'cancelled':
      return 'closed'
    default:
      return 'confirmed'
  }
}

/**
 * The threads a confirmed booking opens (PM-HANDOFF §2.3 rules 1–3):
 * - renter ↔ host;
 * - renter ↔ each vendor with an order on the booking (a vendor still "Waiting to confirm" gets a
 *   thread too, with status 'requested');
 * - owner ↔ vendor, once the vendor has accepted the order.
 * Threads start with no messages and nothing read. Pass the account as `renter`.
 */
export function threadsForBooking(b: ConfirmedBooking, orders: VendorOrder[], renter: Participant): Thread[] {
  const ref = b.reference
  const owner = ownerOfSpace(b.spaceId)
  const endTime = b.startTime && b.unit === 'hour' ? endTimeOf(b.startTime, b.quantity) : undefined
  const base = {
    spaceId: b.spaceId,
    bookingRef: ref,
    date: b.date ?? undefined,
    startTime: b.startTime ?? undefined,
    endTime,
    guests: b.guests,
    occasion: b.occasion,
  }
  const closesAt = b.date ? addDays(b.date, 7) : undefined
  const at = b.confirmedAt
  const host: Participant | null = owner ? { role: 'owner', id: owner.id, name: owner.name } : null
  const threads: Thread[] = []

  if (host) {
    threads.push({
      id: bookingThreadId(ref, host.id), kind: 'booking', participants: [renter, host],
      context: base, status: 'confirmed', createdAt: at, closesAt, lastReadAt: {},
    })
  }
  for (const o of orders.filter((x) => x.bookingRef === ref)) {
    const vendor: Participant = { role: 'vendor', id: o.vendorId, name: vendorName(o.vendorId) }
    const status = threadStatusForOrder(o.status)
    const context = { ...base, vendorId: o.vendorId, orderId: o.id, guests: o.guests ?? b.guests }
    threads.push({
      id: bookingThreadId(ref, o.vendorId), kind: 'booking', participants: [renter, vendor],
      context, status, createdAt: at, closesAt, lastReadAt: {},
    })
    if (host && (status === 'confirmed' || status === 'done')) {
      threads.push({
        id: ownerVendorThreadId(ref, o.vendorId), kind: 'ownerVendor', participants: [host, vendor],
        context, status, createdAt: at, closesAt, lastReadAt: {},
      })
    }
  }
  return threads
}

// ---------- People and messages ----------

export const isParticipant = (t: Thread, v: Viewer) => t.participants.some((p) => p.role === v.role && p.id === v.id)

/** The person on the other side of the thread from the viewer's role. */
export function otherParty(t: Thread, viewerRole: ChatRole): Participant {
  return t.participants[0].role === viewerRole ? t.participants[1] : t.participants[0]
}

export const messagesOf = (threadId: string, msgs: Message[]) =>
  msgs.filter((m) => m.threadId === threadId).sort((a, b) => a.at.localeCompare(b.at))

/** The latest message of a thread (system notes included), or undefined. */
export function lastMessage(threadId: string, msgs: Message[]): Message | undefined {
  const list = messagesOf(threadId, msgs)
  return list[list.length - 1]
}

/** ISO time of the latest message, or the thread's creation. */
export function lastActivity(t: Thread, msgs: Message[]): string {
  return lastMessage(t.id, msgs)?.at ?? t.createdAt
}

// ---------- Unread and reply clock ----------

/** Messages (texts and cards) from the other person after the viewer last read. System notes never count. */
export function unreadCount(t: Thread, msgs: Message[], viewer: ChatRole): number {
  if (!t.participants.some((p) => p.role === viewer)) return 0
  const readAt = t.lastReadAt[viewer] ?? ''
  return msgs.filter((m) => m.threadId === t.id && m.from !== 'system' && m.from !== viewer && m.at > readAt).length
}

/** Unread across the viewer's own threads (the tab dot: `unreadTotal(...) > 0`). */
export function unreadTotal(threads: Thread[], msgs: Message[], viewer: Viewer): number {
  return threads.filter((t) => isParticipant(t, viewer)).reduce((n, t) => n + unreadCount(t, msgs, viewer.role), 0)
}

/** Questions never expire; 24 h is the window for the answer to count towards the reply rate. */
export const REPLY_WINDOW_MS = DAY_MS

/**
 * When the viewer's answer is due: the first message from the other person after the viewer's own
 * latest message, plus 24 h (ISO). Null when the viewer has answered, or the thread is closed or done.
 */
export function replyDeadline(t: Thread, msgs: Message[], viewer: ChatRole): string | null {
  if (t.status === 'closed' || t.status === 'done') return null
  const list = messagesOf(t.id, msgs).filter((m) => m.from !== 'system')
  let firstUnanswered: Message | undefined
  for (const m of list) {
    if (m.from === viewer) firstUnanswered = undefined
    else if (!firstUnanswered) firstUnanswered = m
  }
  if (!firstUnanswered) return null
  return new Date(Date.parse(firstUnanswered.at) + REPLY_WINDOW_MS).toISOString()
}

/** Whole hours left until a deadline (at least 0), for "Reply within 23 h". */
export function hoursLeft(deadline: string, now: Date = new Date()): number {
  return Math.max(0, Math.floor((Date.parse(deadline) - now.getTime()) / (60 * 60 * 1000)))
}

// ---------- Inbox ----------

/** "Thu 17 Dec" from 'YYYY-MM-DD'. */
export function dayLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(y, m - 1, d, 12).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

const byLatest = (msgs: Message[]) => (a: Thread, b: Thread) => lastActivity(b, msgs).localeCompare(lastActivity(a, msgs))

/**
 * The inbox list for the viewer (PM-HANDOFF §2.1). Only the viewer's own threads; empty sections are left out.
 * - Renter: one section per booking ("Thu 17 Dec · MS7-2048", soonest first, host first), then
 *   "Questions · not booked", then "Past".
 * - Owner and vendor: "Needs your reply" (a reply is due), then "Bookings" (owner) or "Orders" (vendor),
 *   then "Questions", then "Past".
 * Inside a section, the latest activity comes first.
 */
export function inboxSections(threads: Thread[], msgs: Message[], viewer: Viewer): InboxSection[] {
  const mine = threads.filter((t) => isParticipant(t, viewer)).sort(byLatest(msgs))
  const past = mine.filter((t) => t.status === 'done' || t.status === 'closed')
  const live = mine.filter((t) => !past.includes(t))
  const sections: InboxSection[] = []
  const push = (key: string, title: string, list: Thread[]) => {
    if (list.length) sections.push({ key, title, ids: list.map((t) => t.id) })
  }

  if (viewer.role === 'renter') {
    const booked = live.filter((t) => t.kind !== 'enquiry')
    const refs = [...new Set(booked.map((t) => t.context.bookingRef ?? ''))]
    const dateOf = (ref: string) => booked.find((t) => t.context.bookingRef === ref)?.context.date ?? '9999'
    refs.sort((a, b) => dateOf(a).localeCompare(dateOf(b)))
    for (const ref of refs) {
      const list = booked
        .filter((t) => (t.context.bookingRef ?? '') === ref)
        .sort((a, b) => Number(otherParty(b, 'renter').role === 'owner') - Number(otherParty(a, 'renter').role === 'owner'))
      const date = list[0].context.date
      push(`booking:${ref}`, date ? `${dayLabel(date)} · ${ref}` : ref, list)
    }
    push('questions', 'Questions · not booked', live.filter((t) => t.kind === 'enquiry'))
  } else {
    const needs = live.filter((t) => replyDeadline(t, msgs, viewer.role) !== null)
    const rest = live.filter((t) => !needs.includes(t))
    push('needs-reply', 'Needs your reply', needs)
    push('bookings', viewer.role === 'owner' ? 'Bookings' : 'Orders', rest.filter((t) => t.kind !== 'enquiry'))
    push('questions', 'Questions', rest.filter((t) => t.kind === 'enquiry'))
  }
  push('past', 'Past', past)
  return sections
}

/** The filter chips each role sees, in order (PM-HANDOFF §2.1). */
export const INBOX_FILTERS: Record<ChatRole, { id: InboxFilter; label: string }[]> = {
  renter: [{ id: 'all', label: 'All' }, { id: 'unread', label: 'Unread' }, { id: 'bookings', label: 'Bookings' }, { id: 'questions', label: 'Questions' }],
  owner: [{ id: 'all', label: 'All' }, { id: 'unread', label: 'Unread' }, { id: 'renters', label: 'Guests' }, { id: 'vendors', label: 'Vendors' }, { id: 'questions', label: 'Questions' }],
  vendor: [{ id: 'all', label: 'All' }, { id: 'unread', label: 'Unread' }, { id: 'renters', label: 'Renters' }, { id: 'owners', label: 'Hosts' }, { id: 'questions', label: 'Questions' }],
}

/** Whether a thread shows under a filter chip. */
export function matchesFilter(t: Thread, filter: InboxFilter, msgs: Message[], viewer: ChatRole): boolean {
  const other = otherParty(t, viewer).role
  switch (filter) {
    case 'all': return true
    case 'unread': return unreadCount(t, msgs, viewer) > 0
    case 'renters': return other === 'renter'
    case 'owners': return other === 'owner'
    case 'vendors': return other === 'vendor'
    case 'questions': return t.kind === 'enquiry'
    case 'bookings': return t.kind !== 'enquiry'
  }
}

/** The system note a new thread starts with (same words for both sides). */
export function openingNote(t: Thread): string {
  const ref = t.context.bookingRef ? ` · ${t.context.bookingRef}` : ''
  if (t.kind === 'enquiry') return 'Asked before booking. Nothing is held yet.'
  if (t.kind === 'ownerVendor') return `Order accepted${ref} · plan the visit here`
  const vendor = t.participants.some((p) => p.role === 'vendor')
  if (!vendor) return `Booking confirmed${ref}`
  return t.status === 'requested' ? `Order sent${ref} · waiting to confirm` : `Order confirmed${ref}`
}

// ---------- Routes and quick replies (shared with CH-B, CH-C, CH-F, CH-G) ----------

/** Where each role's Chat lives (PM-HANDOFF §3.1). CH-B registers these routes. */
export const CHAT_ROOT: Record<ChatRole, string> = { renter: '/chat', owner: '/owner/chat', vendor: '/vendor/chat' }

/** The route of a thread, or of the pinned assistant with AI_THREAD_ID ('ai' → '/chat/assistant'). */
export function threadPath(role: ChatRole, threadId: string): string {
  return `${CHAT_ROOT[role]}/${threadId === 'ai' ? 'assistant' : encodeURIComponent(threadId)}`
}

/**
 * The quick-reply chips above the composer, by who is writing to whom (from the proposal mocks and
 * the former Assistant HOST_TOPICS). No exclamation marks.
 */
export function quickReplies(t: Thread, viewer: ChatRole): string[] {
  const other = otherParty(t, viewer).role
  const question = t.kind === 'enquiry'
  if (viewer === 'renter' && other === 'owner') return question ? ['Thanks', 'Is parking free?', 'Can we bring a caterer?'] : ['Extra chairs', 'Parking', 'Directions', 'Early set-up']
  if (viewer === 'renter' && other === 'vendor') return question ? ['Thanks', 'How early do you set up?', 'Do you take it down after?'] : ['Looks great', 'Bigger logo', 'What time do you arrive?']
  if (viewer === 'owner' && other === 'renter') return question ? ['Yes, it’s free', 'Shade covers half', 'Suggest a date'] : ['Gate B details', 'Parking', 'See you on the day']
  if (viewer === 'owner' && other === 'vendor') return ['Send access details', 'Approve visit', 'Suggest a time']
  if (viewer === 'vendor' && other === 'renter') return question ? ['Yes, we can', 'Need the logo file', 'Busy that day'] : ['I’m 10 minutes away', 'Set-up is done', 'Proof is ready']
  return ['I’m 10 minutes away', 'I’m at the gate', 'Set-up is done']
}
