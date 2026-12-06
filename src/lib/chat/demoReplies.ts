import { otherParty } from './rules'
import type { ChatCard, ChatRole, Message, Thread } from './types'

/**
 * Scripted answers from "the other side", so the preview feels two-sided (PM-HANDOFF §3.3).
 * The inbox store plays them after a short delay when the visitor sends something.
 * They are canned demo lines, not AI: the AI only lives in the pinned Masa7a assistant.
 */

export interface DemoReply {
  /** Milliseconds after the visitor's message. */
  delayMs: number
  /** Who answers (the other participant). */
  from: ChatRole
  text?: string
  card?: ChatCard
  /** Changes a card already in the thread, e.g. the host approves a change request. */
  cardUpdate?: { messageId: string; patch: Partial<ChatCard> }
}

/** How long a canned reply "types": 2.2 s plus a little per character, at most 4 s. */
export const replyDelay = (text: string) => Math.min(4000, 2200 + text.length * 12)

const has = (text: string, ...words: string[]) => words.some((w) => text.includes(w))

function hostText(t: Thread, text: string): string {
  if (t.kind === 'enquiry') {
    if (has(text, 'park')) return 'Parking is free for up to 15 cars, right by the entrance.'
    if (has(text, 'cater', 'food')) return 'Yes, any licensed caterer is welcome. They use the service door.'
    if (has(text, 'shade', 'sun')) return 'The shade covers about half the space until sunset. After 5 pm it is all in the shade.'
    if (has(text, 'set up', 'set-up', 'early', 'earlier')) return 'Yes, you can set up 2 hours before at no extra cost.'
    if (has(text, 'private', 'pool')) return 'Yes, it is private for your group the whole time.'
    return 'Thanks for asking. That works. Send a request when you are ready and I will confirm within 24 hours.'
  }
  if (t.kind === 'ownerVendor') {
    if (has(text, 'time', ':', 'arrive', 'come')) return 'That works. Gate B is open for you, and the lift is free.'
    return 'Thanks, noted. Call me through the app if you need anything on the day.'
  }
  if (has(text, 'chair')) return 'There are 40 extra chairs on site. We set them out before you arrive.'
  if (has(text, 'park')) return 'Parking is free under the building for 20 cars. Tell your guests to say "Masa7a" at the barrier.'
  if (has(text, 'direction', 'where', 'gate')) return 'Use Gate B on the Corniche side. The pin is on your pass.'
  if (has(text, 'thank')) return 'You are welcome. See you on the day.'
  return 'Noted, thank you. I will make sure it is ready.'
}

function vendorText(t: Thread, text: string, toOwner: boolean): string {
  if (toOwner) {
    if (has(text, 'gate', 'access', 'lift', 'socket', 'power')) return 'Perfect, thank you. See you at 3:15.'
    if (has(text, 'time', 'instead', ':')) return 'That works for us. We will be there on time.'
    return 'Thanks, noted.'
  }
  if (t.kind === 'enquiry') return 'Yes, we can. We will send you a quote here within the hour.'
  if (has(text, 'arrive', 'what time', 'when')) return 'We arrive at 3:15 with the van and finish by 5.'
  if (has(text, 'logo', 'bigger', 'change')) return 'Sure. Proof 2 with a bigger logo comes this afternoon.'
  if (has(text, 'great', 'approve', 'good', 'thank')) return 'Thank you. We print it tomorrow morning.'
  return 'Noted, thank you.'
}

function renterText(t: Thread, text: string): string {
  if (t.kind === 'enquiry') return 'That helps, thank you. I will send a request tonight.'
  if (has(text, 'access', 'gate')) return 'Got it, thank you.'
  return 'Thank you.'
}

/**
 * The canned answer to `sent` in thread `t`, or an empty list. `sent.from` is the visitor's role.
 * A pending change request is approved by the host, with a short note (the store stamps `decidedAt`).
 */
export function scriptedReplies(t: Thread, sent: Message): DemoReply[] {
  if (sent.from === 'system') return []
  const other = otherParty(t, sent.from).role
  const text = (sent.text ?? '').toLowerCase()

  if (sent.card?.type === 'changeRequest' && sent.card.status === 'pending' && other === 'owner') {
    const note = 'Approved, no extra charge. See you then.'
    return [
      { delayMs: 3500, from: 'owner', cardUpdate: { messageId: sent.id, patch: { status: 'approved' } } },
      { delayMs: 3600, from: 'owner', text: note },
    ]
  }
  if (sent.lang === 'ar') {
    const reply = 'شكرًا، وصلت رسالتك. سأرد بالتفاصيل قريبًا.'
    return [{ delayMs: replyDelay(reply), from: other, text: reply }]
  }

  let reply: string
  if (other === 'owner') reply = hostText(t, text)
  else if (other === 'vendor') reply = vendorText(t, text, sent.from === 'owner')
  else reply = renterText(t, text)
  return [{ delayMs: replyDelay(reply), from: other, text: reply }]
}
