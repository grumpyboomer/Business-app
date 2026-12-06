import { getSpace } from '../../data/spaces'
import { draftLive, type DraftRequest } from '../aiAssistant'
import { demoWait, isAutopilotRunning } from '../demo/bus'
import { dayLabel, otherParty } from './rules'
import { viewerLang, type ChatLang } from './translate'
import type { ChatRole, Message, Participant, Thread } from './types'

/**
 * Smart help in person-to-person chats (CH-I, 5 Dec 2026): saved replies and ✦ Draft a reply.
 * PM-HANDOFF decision 7: the AI only suggests. A saved reply or a draft fills the composer, and the
 * person always taps Send. A draft is the person's own message once they send it; the AI never writes
 * in the thread as the host, a vendor or anyone else.
 */

// ---------- Saved replies ----------

export interface SavedReply {
  id: string
  /** Short title in the list. */
  label: string
  /** The words, with `{name}` (the other person) and `{date}` (the event day) filled in on pick. */
  text: string
}

/** The demo's saved replies for each role. No exclamation marks. */
export const SAVED_REPLIES: Record<ChatRole, SavedReply[]> = {
  owner: [
    { id: 'free', label: 'The date is free', text: 'Hi {name}, {date} is free. Send a request when you are ready and I will confirm within 24 hours.' },
    { id: 'access', label: 'Access and set-up', text: 'Hi {name}, the loading gate and the lift open 2 hours before your start on {date}.' },
    { id: 'parking', label: 'Parking and catering', text: 'Hi {name}, parking is free for your guests, and any licensed caterer is welcome.' },
    { id: 'taken', label: 'Date is taken', text: 'Hi {name}, sorry, {date} is taken. Could another day work for you?' },
  ],
  vendor: [
    { id: 'can-do', label: 'Yes, we can', text: 'Hi {name}, yes, we can do that for {date}. A quote follows here within the hour.' },
    { id: 'timing', label: 'Arrival and take-down', text: 'Hi {name}, we arrive 2 hours before the start on {date} and take everything down after.' },
    { id: 'proof', label: 'Proof is ready', text: 'Hi {name}, the proof is ready for you to check. We print once you approve it.' },
  ],
  renter: [
    { id: 'still-on', label: 'Still on', text: 'Hi {name}, we are still on for {date}. See you then.' },
    { id: 'earlier', label: 'Start earlier', text: 'Hi {name}, could we start setting up an hour earlier on {date}?' },
    { id: 'thanks', label: 'Thanks', text: 'Thanks {name}, that answers it.' },
  ],
}

/** How to greet the other person: a first name for people, the full name for a business (a vendor). */
export function greetName(p: Participant): string {
  return p.role === 'vendor' ? p.name : p.name.split(' ')[0]
}

/** Fills `{name}` and `{date}` from the thread ("the day" when it has no date). */
export function fillPlaceholders(text: string, t: Thread, viewer: ChatRole): string {
  const date = t.context.date ? dayLabel(t.context.date) : 'the day'
  return text.replace(/\{name\}/g, greetName(otherParty(t, viewer))).replace(/\{date\}/g, date)
}

/** The viewer's saved replies, ready to drop into the composer. */
export function savedRepliesFor(t: Thread, viewer: ChatRole): SavedReply[] {
  return SAVED_REPLIES[viewer].map((r) => ({ ...r, text: fillPlaceholders(r.text, t, viewer) }))
}

// ---------- ✦ Draft a reply ----------

const has = (text: string, ...words: string[]) => words.some((w) => text.includes(w))

/** One line about the booking or question, for the live draft. */
export function aboutLine(t: Thread): string {
  const c = t.context
  return [
    c.bookingRef && `booking ${c.bookingRef}`,
    t.kind === 'enquiry' && 'a question before booking, nothing is held yet',
    c.serviceLabel,
    c.spaceId && getSpace(c.spaceId)?.name,
    c.date && dayLabel(c.date),
    c.startTime && (c.endTime ? `${c.startTime}–${c.endTime}` : `from ${c.startTime}`),
    c.guests && `${c.guests} guests`,
  ].filter(Boolean).join(', ')
}

/** The thread as the server wants it: text messages only, oldest first, the last 12. */
export function draftRequest(t: Thread, msgs: Message[], viewer: ChatRole): DraftRequest {
  const me = t.participants.find((p) => p.role === viewer) ?? { role: viewer, name: 'Me' }
  const them = otherParty(t, viewer)
  return {
    as: { role: me.role, name: me.name },
    to: { role: them.role, name: them.name },
    about: aboutLine(t),
    messages: msgs
      .filter((m) => m.from !== 'system' && m.text?.trim())
      .slice(-12)
      .map((m) => ({ mine: m.from === viewer, text: m.text!.trim() })),
    lang: viewerLang(msgs, viewer),
  }
}

/**
 * The offline draft: a short reply to the other person's latest message, by who is writing to whom.
 * Uses only facts the demo already shows (Gate B, the free date, the set-up time).
 */
export function cannedDraft(t: Thread, msgs: Message[], viewer: ChatRole): string {
  const them = otherParty(t, viewer)
  const name = greetName(them)
  const date = t.context.date ? dayLabel(t.context.date) : 'the day'
  const lang: ChatLang = viewerLang(msgs, viewer)
  const said = msgs.filter((m) => m.from !== 'system' && m.text?.trim())
  const last = said.at(-1)?.from === them.role ? said.at(-1) : undefined
  if (lang === 'ar' || last?.lang === 'ar') return `شكرًا ${name}، وصلت رسالتك. سأرد بالتفاصيل قريبًا.`
  if (!last) return `Hi ${name}, just checking you saw my last message about ${date}.`
  // Everything they said since the viewer last wrote (Dana asks two things in two messages).
  const mineAt = said.map((m) => m.from).lastIndexOf(viewer)
  const sinceMine = said.slice(mineAt + 1)
  const text = sinceMine.map((m) => m.text!).join(' ').toLowerCase()

  if (viewer === 'owner') {
    if (them.role === 'vendor') {
      const parts = [`Hi ${name}, welcome.`]
      if (has(text, 'gate', 'loading')) parts.push('The loading bay is Gate B, and the lift is free for you.')
      if (has(text, 'socket', 'power')) parts.push('There is a power socket by the entrance you can use for the sign.')
      if (parts.length === 1) parts.push('That works. Call me through the app if you need anything on the day.')
      return parts.join(' ')
    }
    if (t.kind === 'enquiry') {
      if (has(text, 'shade', 'sun')) return `Hi ${name}, yes. About half the space is in the shade in the afternoon, and after 5 pm it is all in the shade. ${date} is still free.`
      if (has(text, 'park')) return `Hi ${name}, parking is free for your guests, right by the entrance.`
      if (has(text, 'cater', 'food')) return `Hi ${name}, yes, any licensed caterer is welcome. They use the service door.`
      if (has(text, 'set up', 'set-up', 'early')) return `Hi ${name}, yes, you can set up 2 hours before at no extra cost.`
      return `Hi ${name}, thanks for asking. ${date} is free. Send a request when you are ready and I will confirm within 24 hours.`
    }
    return `Hi ${name}, noted. Everything will be ready for ${date}.`
  }

  if (viewer === 'vendor') {
    if (them.role === 'owner') {
      const time = /\b\d{1,2}:\d{2}\b/.exec(last.text!)?.[0]
      return time ? `Hi ${name}, ${time} works for us. See you then.` : `Hi ${name}, that works for us. See you on the day.`
    }
    if (t.kind === 'enquiry') return `Hi ${name}, yes, we can do that for ${date}. I will send a quote here within the hour.`
    return `Hi ${name}, noted. We will have it ready for ${date}.`
  }

  if (t.kind === 'enquiry') return `Thanks ${name}, that helps. I will send a request soon.`
  if (has(text, 'proof')) return `Thanks ${name}, the proof looks good.`
  return `Thanks ${name}, see you on ${date}.`
}

export interface Draft {
  text: string
  /** From Claude (true) or the canned draft (false). */
  live: boolean
}

/** No exclamation marks in anything the app suggests. */
const calm = (s: string) => s.replace(/!+/g, '.').replace(/\.\.+/g, '.')

/** ✦ Draft a reply: live first, the canned draft if that fails. The caller only fills the composer. */
export async function draftReply(t: Thread, msgs: Message[], viewer: ChatRole, signal?: AbortSignal): Promise<Draft> {
  // The autopilot always shows the canned draft, so it plays the same offline and online.
  if (isAutopilotRunning()) {
    await demoWait(700, signal)
    return { text: cannedDraft(t, msgs, viewer), live: false }
  }
  const live = await draftLive(draftRequest(t, msgs, viewer), signal)
  return live ? { text: calm(live), live: true } : { text: cannedDraft(t, msgs, viewer), live: false }
}
