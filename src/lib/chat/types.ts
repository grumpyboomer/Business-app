import type { OccasionId } from '../../config/occasions'
import type { Role } from '../tabs'

/**
 * Chat (5 Dec 2026, PM-HANDOFF §3.3): person-to-person threads for the three demo roles.
 *
 * - Every thread is 1-to-1 (no group chat), and its two participants always have different roles,
 *   so "read up to" and "whose turn" can be keyed by role.
 * - The Masa7a assistant is NOT stored here: it stays in components/assistant/chatStore.ts and is
 *   pinned above these threads by the inbox. AI_THREAD_ID is the id the inbox and routes use for it.
 * - Everything here is fictional demo data. Nothing is sent anywhere.
 */

export type ChatRole = Role

/** One side of a thread. `id` is the owner id, vendor id or a renter id (see DEMO_PEOPLE). */
export interface Participant {
  role: ChatRole
  id: string
  name: string
}

/** Who is looking at the inbox: a role plus the account's id (one demo account per role). */
export type Viewer = Pick<Participant, 'role' | 'id'>

/** The id of the pinned Masa7a assistant row (it is not a Thread). */
export const AI_THREAD_ID = 'ai'

export type ThreadKind = 'ai' | 'enquiry' | 'booking' | 'ownerVendor'

/**
 * Drives the context-bar pill.
 * question = asked before booking · requested = waiting for the other side to confirm ·
 * confirmed = booked · done = event over · closed = declined, cancelled or read-only.
 */
export type ThreadStatus = 'question' | 'requested' | 'confirmed' | 'done' | 'closed'

/** What the thread is about. Shown in the context bar; prefilled from the plan for questions. */
export interface ThreadContext {
  spaceId?: string
  vendorId?: string
  /** A catalogue item or service the question is about (vendor questions). */
  serviceId?: string
  /** Free label for the service, e.g. "Flower wall, 2 m". */
  serviceLabel?: string
  bookingRef?: string
  orderId?: string
  /** 'YYYY-MM-DD' */
  date?: string
  /** 'HH:MM' */
  startTime?: string
  endTime?: string
  guests?: number | null
  occasion?: OccasionId | null
}

export interface Thread {
  /** 'enq-<spaceId|vendorId>-<n>' · 'bk-<ref>-<otherId>' · 'ov-<ref>-<vendorId>' (see rules.ts) */
  id: string
  kind: Exclude<ThreadKind, 'ai'>
  /** Always two people, always two different roles. */
  participants: [Participant, Participant]
  context: ThreadContext
  status: ThreadStatus
  /** ISO timestamp. */
  createdAt: string
  /** 'YYYY-MM-DD': event day + 7 days. Read-only after (P1, CH-J). */
  closesAt?: string
  /** ISO timestamp per role: messages from the other side after this are unread. */
  lastReadAt: Partial<Record<ChatRole, string>>
}

// ---------- Cards (structured messages) ----------

/** A change to a booking, asked in chat and answered by the host. Chat never changes a booking by itself. */
export interface ChangeRequestCard {
  type: 'changeRequest'
  /** "Early set-up from 3:00 pm" */
  title: string
  detail?: string
  status: 'pending' | 'approved' | 'declined'
  /** ISO timestamp of the host's answer. */
  decidedAt?: string
}

/** Access details the host sent (gate, lift, on-site contact). */
export interface AccessCard {
  type: 'access'
  title: string
  detail: string
}

/** A vendor's proof (e.g. a welcome sign) for the renter to approve. */
export interface ProofCard {
  type: 'proof'
  title: string
  detail: string
  /** The lines drawn on the proof, top to bottom. */
  lines: string[]
  status: 'pending' | 'approved' | 'changes'
}

/** "26 Dec is free": the host's answer to a question, with Request to book. */
export interface AvailabilityCard {
  type: 'availability'
  /** 'YYYY-MM-DD' */
  date: string
  free: boolean
  detail: string
}

/** A vendor's quote (P1, CH-H): line items in SAR, valid 3 days once sent. */
export interface QuoteCard {
  type: 'quote'
  /** `itemId` and `qty` (optional) name the catalogue item, so a line can be read back without parsing its label. */
  lines: { label: string; amountSAR: number; itemId?: string; qty?: number }[]
  totalSAR: number
  status: 'draft' | 'sent' | 'accepted' | 'expired'
  expiresAt?: string
}

/** A host's offer (P1, CH-H): one price, valid 24 h once sent. */
export interface OfferCard {
  type: 'offer'
  amountSAR: number
  detail: string
  status: 'draft' | 'sent' | 'accepted' | 'expired'
  expiresAt?: string
}

export type ChatCard = ChangeRequestCard | AccessCard | ProofCard | AvailabilityCard | QuoteCard | OfferCard
export type ChatCardType = ChatCard['type']

/** 'text' and 'system' have no card; every other kind equals its card's `type`. */
export type MessageKind = 'text' | 'system' | ChatCardType

export interface Message {
  id: string
  threadId: string
  from: ChatRole | 'system'
  /**
   * Already masked where the thread hides contacts (see rules.masksContacts): hidden details
   * are replaced by MASK_TOKEN, which the thread screen draws as a "hidden until booked" chip.
   */
  text?: string
  /** How many contact details were hidden in `text` (0 or absent: none). */
  masked?: number
  /** For the Translate link (P1). */
  lang?: 'en' | 'ar'
  /** ISO timestamp. */
  at: string
  kind: MessageKind
  card?: ChatCard
}

/** A section of the inbox list: a heading and the thread ids under it, in display order. */
export interface InboxSection {
  /** Stable key, e.g. 'needs-reply', 'booking:MS7-2048', 'questions'. */
  key: string
  title: string
  ids: string[]
}

/** The inbox filter chips (All · Unread · Guests/Renters · Vendors/Hosts · Questions · Bookings). */
export type InboxFilter = 'all' | 'unread' | 'renters' | 'owners' | 'vendors' | 'questions' | 'bookings'
