import { useMemo, useSyncExternalStore } from 'react'
import { loadJourney, type ConfirmedBooking } from '../../lib/journey'
import type { VendorOrder } from '../../lib/vendorOrders'
import { DEMO_VIEWERS, seedInbox, type InboxData } from '../../lib/chat/demo'
import { scriptedReplies } from '../../lib/chat/demoReplies'
import {
  langOf,
  maskContacts,
  masksContacts,
  messagesOf,
  openingNote,
  threadsForBooking,
  unreadTotal,
} from '../../lib/chat/rules'
import type { ChatCard, ChatRole, Message, Participant, Thread, ThreadContext } from '../../lib/chat/types'

/**
 * The person-to-person inbox (CH-A, 5 Dec 2026). A module store read with useSyncExternalStore and
 * kept in sessionStorage (`masa7a-inbox-v1`), so threads survive a refresh and moving between tabs.
 * Seeded on first read from lib/chat/demo.ts. The Masa7a assistant is NOT here: it stays in
 * components/assistant/chatStore.ts (the inbox only pins a row for it).
 *
 * Read:   useInbox() · useThread(id) · useUnreadTotal(role) · getInbox()
 * Write:  createEnquiry() · send() · postCard() · updateCard() · markRead()
 * Upkeep: syncBookings() (threads for new bookings) · resetInbox() (Reset demo)
 *
 * Texts in questions and unconfirmed threads are masked on the way in (rules.maskContacts).
 * After the visitor sends, the other side answers with a canned line (lib/chat/demoReplies.ts).
 */

export const INBOX_KEY = 'masa7a-inbox-v1'

let state: InboxData | null = null
const listeners = new Set<() => void>()
const timers = new Set<ReturnType<typeof setTimeout>>()
let counter = 0

function storage(): Storage | undefined {
  try {
    return typeof sessionStorage === 'undefined' ? undefined : sessionStorage
  } catch {
    return undefined
  }
}

function load(): InboxData {
  const s = storage()
  try {
    const raw = s?.getItem(INBOX_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as InboxData
      if (Array.isArray(parsed.threads) && Array.isArray(parsed.messages)) return parsed
    }
  } catch {
    // Unreadable storage: start from the seed.
  }
  const fresh = seedInbox(loadJourney(s).vendor.orders)
  save(fresh)
  return fresh
}

function save(data: InboxData) {
  try {
    storage()?.setItem(INBOX_KEY, JSON.stringify(data))
  } catch {
    // Private mode or full storage: the inbox still works for this page view.
  }
}

/** The current inbox. The same object until something changes (safe for useSyncExternalStore). */
export function getInbox(): InboxData {
  if (!state) state = load()
  return state
}

function commit(next: InboxData) {
  state = next
  save(next)
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** All threads and messages. Re-renders on every change. */
export function useInbox(): InboxData {
  return useSyncExternalStore(subscribe, getInbox, getInbox)
}

/** One thread and its messages (oldest first), or null if there is no such thread. */
export function useThread(threadId: string | undefined): { thread: Thread; messages: Message[] } | null {
  const inbox = useInbox()
  return useMemo(() => {
    const thread = inbox.threads.find((t) => t.id === threadId)
    return thread ? { thread, messages: messagesOf(thread.id, inbox.messages) } : null
  }, [inbox, threadId])
}

/** Unread person-to-person messages for the demo account of `role` (the Chat tab dot). */
export function useUnreadTotal(role: ChatRole): number {
  const inbox = useInbox()
  return useMemo(() => unreadTotal(inbox.threads, inbox.messages, DEMO_VIEWERS[role]), [inbox, role])
}

// ---------- Writing ----------

const nowIso = () => new Date().toISOString()
const newId = () => `m-${Date.now().toString(36)}-${++counter}`

function withThread(threadId: string, fn: (t: Thread) => Thread): Thread[] {
  return getInbox().threads.map((t) => (t.id === threadId ? fn(t) : t))
}

/** Adds a message; the sender has read everything up to it. Returns null if the thread does not exist. */
function append(threadId: string, from: ChatRole | 'system', body: { text?: string; card?: ChatCard }): Message | null {
  const inbox = getInbox()
  const thread = inbox.threads.find((t) => t.id === threadId)
  if (!thread) return null
  const at = nowIso()
  let text = body.text
  let masked = 0
  if (text !== undefined && from !== 'system' && masksContacts(thread)) ({ text, masked } = maskContacts(text))
  const msg: Message = {
    id: newId(), threadId, from, at,
    kind: from === 'system' ? 'system' : body.card ? body.card.type : 'text',
    ...(text !== undefined && { text, lang: langOf(text) }),
    ...(masked > 0 && { masked }),
    ...(body.card && { card: body.card }),
  }
  const threads = from === 'system' ? inbox.threads : withThread(threadId, (t) => ({ ...t, lastReadAt: { ...t.lastReadAt, [from]: at } }))
  commit({ threads, messages: [...inbox.messages, msg] })
  return msg
}

/** Pending canned text replies per thread: a newer message from the visitor replaces them (one answer, not two). */
const pendingText = new Map<string, ReturnType<typeof setTimeout>[]>()

function playReplies(threadId: string, sent: Message) {
  const thread = getInbox().threads.find((t) => t.id === threadId)
  if (!thread) return
  for (const old of pendingText.get(threadId) ?? []) {
    clearTimeout(old)
    timers.delete(old)
  }
  pendingText.delete(threadId)
  for (const r of scriptedReplies(thread, sent)) {
    const timer = setTimeout(() => {
      timers.delete(timer)
      if (r.cardUpdate) updateCard(r.cardUpdate.messageId, r.cardUpdate.patch)
      if (r.text !== undefined || r.card) append(threadId, r.from, { text: r.text, card: r.card })
    }, r.delayMs)
    timers.add(timer)
    if (!r.cardUpdate) pendingText.set(threadId, [...(pendingText.get(threadId) ?? []), timer])
  }
}

/**
 * Sends a text as `from` (the visitor's role). Masks contacts where the thread hides them.
 * The other side answers with a canned line unless `reply: false`.
 */
export function send(threadId: string, from: ChatRole, text: string, opts: { reply?: boolean } = {}): Message | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  const msg = append(threadId, from, { text: trimmed })
  if (msg && opts.reply !== false) playReplies(threadId, msg)
  return msg
}

/**
 * Posts a card (change request, access details, proof, availability, quote, offer), with optional text.
 * A pending change request sent to a host is approved by the demo host a few seconds later.
 */
export function postCard(threadId: string, from: ChatRole, card: ChatCard, text?: string, opts: { reply?: boolean } = {}): Message | null {
  const msg = append(threadId, from, { card, text })
  if (msg && opts.reply !== false) playReplies(threadId, msg)
  return msg
}

/** Changes a card in place (Approve a proof, answer a change request). A new status stamps `decidedAt` on change requests. */
export function updateCard(messageId: string, patch: Partial<ChatCard>) {
  const inbox = getInbox()
  const messages = inbox.messages.map((m) => {
    if (m.id !== messageId || !m.card) return m
    const card = { ...m.card, ...patch } as ChatCard
    if (card.type === 'changeRequest' && 'status' in patch) card.decidedAt = nowIso()
    return { ...m, card }
  })
  commit({ threads: inbox.threads, messages })
}

/** The viewer's role has read the thread up to now. */
export function markRead(threadId: string, role: ChatRole) {
  const inbox = getInbox()
  const t = inbox.threads.find((x) => x.id === threadId)
  if (!t || !t.participants.some((p) => p.role === role)) return
  const last = messagesOf(threadId, inbox.messages).at(-1)?.at ?? ''
  if ((t.lastReadAt[role] ?? '') >= last) return
  commit({ threads: withThread(threadId, (x) => ({ ...x, lastReadAt: { ...x.lastReadAt, [role]: nowIso() } })), messages: inbox.messages })
}

export interface EnquiryInput {
  /** The renter asking (usually DEMO_VIEWERS.renter). */
  from: Participant
  /** The host (role 'owner') or vendor (role 'vendor') being asked. */
  to: Participant
  /** Space or service, date, hours, guests and occasion from the plan. Never empty: pass what the plan has. */
  context: ThreadContext
  text: string
}

/**
 * Asks a host or vendor before booking (case 1). Reopens the open question to the same person about the
 * same space or vendor, otherwise starts a new one. Nothing is held or paid. Returns the thread id.
 */
export function createEnquiry({ from, to, context, text }: EnquiryInput): string {
  const inbox = getInbox()
  const subject = to.role === 'vendor' ? (context.vendorId ?? to.id) : (context.spaceId ?? to.id)
  const open = inbox.threads.find(
    (t) => t.kind === 'enquiry' && t.status === 'question'
      && t.participants.some((p) => p.id === from.id) && t.participants.some((p) => p.id === to.id)
      && (to.role === 'vendor' ? (t.context.vendorId ?? to.id) : (t.context.spaceId ?? to.id)) === subject,
  )
  let id = open?.id
  if (open) {
    commit({ threads: withThread(open.id, (t) => ({ ...t, context: { ...t.context, ...context } })), messages: inbox.messages })
  } else {
    const n = inbox.threads.filter((t) => t.id.startsWith(`enq-${subject}-`)).length + 1
    id = `enq-${subject}-${n}`
    const thread: Thread = {
      id, kind: 'enquiry', participants: [from, to],
      context: to.role === 'vendor' ? { ...context, vendorId: context.vendorId ?? to.id } : context,
      status: 'question', createdAt: nowIso(), lastReadAt: {},
    }
    commit({ threads: [...inbox.threads, thread], messages: inbox.messages })
    append(id, 'system', { text: openingNote(thread) })
  }
  send(id!, from.role, text)
  return id!
}

/**
 * Opens the threads of every confirmed booking that has none yet (host, each vendor, owner ↔ vendor)
 * and keeps vendor thread statuses in step with their orders. Safe to call on every render: it only
 * writes when something changed. `renter` is the account that booked.
 */
export function syncBookings(bookings: ConfirmedBooking[], orders: VendorOrder[], renter: Participant = DEMO_VIEWERS.renter) {
  const inbox = getInbox()
  const byId = new Map(inbox.threads.map((t) => [t.id, t]))
  const added: Thread[] = []
  const notes: Message[] = []
  let changed = false
  for (const b of bookings) {
    for (const t of threadsForBooking(b, orders, renter)) {
      const existing = byId.get(t.id)
      if (!existing) {
        added.push(t)
        notes.push({ id: newId(), threadId: t.id, from: 'system', at: nowIso(), kind: 'system', text: openingNote(t), lang: 'en' })
      } else if (existing.status !== t.status && existing.kind !== 'enquiry') {
        byId.set(t.id, { ...existing, status: t.status })
        changed = true
      }
    }
  }
  if (!added.length && !changed) return
  commit({ threads: [...byId.values(), ...added], messages: [...inbox.messages, ...notes] })
}

/** Back to the seeded demo inbox (Reset demo). Cancels pending canned replies. */
export function resetInbox() {
  timers.forEach((t) => clearTimeout(t))
  timers.clear()
  pendingText.clear()
  try {
    storage()?.removeItem(INBOX_KEY)
  } catch {
    // ignore
  }
  state = null
  listeners.forEach((l) => l())
}
