import { STATUS_ALIAS, STATUS_EMOJI, statusEmoji, type StatusEmojiKey } from '../../lib/emoji'
import Emoji from './Emoji'

/**
 * One status look for every role (UI-5, P0-7): emoji + word + tint, from one table.
 *
 *   <StatusPill status="on-the-way" />                          🚚 On the way (good)
 *   <StatusPill status="declined" />                            Declined (muted, no emoji)
 *   <StatusPill status="set-up" label="Setting up · 16:30" />   keeps the emoji and tint, your words
 *   <StatusPill status="waiting" label="Waiting to confirm" />  ⏳ wait tone
 *
 * `status` is any stored status word (vendor orders, owner requests, renter bookings, spaces); it
 * maps through STATUS_ALIAS in lib/emoji.ts. An unknown word shows itself in the muted look.
 * The word always shows in full: a long label wraps (keep labels short enough for 2 lines).
 */

export type StatusTone = 'action' | 'wait' | 'info' | 'good' | 'done' | 'bad' | 'muted'

/** The tone of each shared status. */
export const STATUS_TONE: Record<StatusEmojiKey, StatusTone> = {
  'needs-answer': 'action',
  'quote-needed': 'action',
  'time-suggested': 'action',
  requested: 'wait',
  upcoming: 'info',
  'access-approved': 'info',
  confirmed: 'good',
  'on-the-way': 'good',
  'in-progress': 'good',
  listed: 'good',
  done: 'done',
  'packed-down': 'done',
  'paid-out': 'done',
  issue: 'bad',
  paused: 'muted',
  draft: 'muted',
  'coming-later': 'muted',
}

/** Default words for each shared status (sentence case). */
const KEY_LABEL: Record<StatusEmojiKey, string> = {
  'needs-answer': 'Needs your answer',
  requested: 'Waiting',
  'quote-needed': 'Send a price',
  'time-suggested': 'New time suggested',
  confirmed: 'Confirmed',
  'access-approved': 'Access approved',
  'on-the-way': 'On the way',
  'in-progress': 'In progress',
  'packed-down': 'Packed down',
  done: 'Done',
  'paid-out': 'Paid',
  upcoming: 'Upcoming',
  listed: 'Listed',
  paused: 'Paused',
  draft: 'Draft',
  issue: 'Issue',
  'coming-later': 'Coming later',
}

/** Stored words whose own default reads better than their shared status's word. */
const WORD_LABEL: Record<string, string> = {
  quoted: 'Price sent',
  accepted: 'Accepted',
  'set-up': 'Set up',
  completed: 'Done',
  pending: 'Waiting',
  waiting: 'Waiting',
  approved: 'Approved',
  scheduled: 'Scheduled',
  live: 'Happening now',
  past: 'Done',
  'send-price': 'Send a price',
  'issue-reported': 'Issue reported',
  declined: 'Declined',
  cancelled: 'Cancelled',
  canceled: 'Cancelled',
}

const TONE_CLASS: Record<StatusTone, string> = {
  action: 'bg-mint text-deep',
  wait: 'bg-wait-tint text-ink',
  // A little stronger than the sky-tint token, so info never reads as good (mint) at a glance.
  info: 'bg-[color-mix(in_srgb,var(--sr-cyan)_24%,var(--c-white))] text-ink',
  good: 'bg-mint-tint text-ink',
  done: 'bg-ink/8 text-ink dark:bg-paper/12',
  bad: 'bg-danger-tint text-ink',
  muted: 'border border-line text-slate',
}

function sentence(word: string): string {
  const s = word.replace(/[-_]+/g, ' ').trim()
  return s ? s[0].toUpperCase() + s.slice(1) : s
}

/** The tone for a stored status word; muted for declined, cancelled and unknown words. */
export function statusTone(status: string): StatusTone {
  const key = STATUS_ALIAS[status] ?? (status in STATUS_EMOJI ? (status as StatusEmojiKey) : undefined)
  return key ? STATUS_TONE[key] : 'muted'
}

/** The default word for a stored status ("on-the-way" → "On the way"). */
export function statusLabel(status: string): string {
  if (WORD_LABEL[status]) return WORD_LABEL[status]
  const key = STATUS_ALIAS[status]
  return key ? KEY_LABEL[key] : sentence(status)
}

export interface StatusPillProps {
  /** A stored status word: 'requested', 'on-the-way', 'declined', 'pending', 'listed'… */
  status: string
  /** Your own words (keeps the status's emoji and tone). */
  label?: string
  /** Override the tone, for a status whose meaning depends on the viewer. */
  tone?: StatusTone
  className?: string
}

export default function StatusPill({ status, label, tone, className = '' }: StatusPillProps) {
  const t = tone ?? statusTone(status)
  return (
    <span
      data-tone={t}
      className={`inline-flex max-w-full shrink-0 items-center rounded-full px-2.5 py-1 text-left text-[12px] font-semibold leading-4 ${TONE_CLASS[t]} ${className}`}
    >
      <Emoji char={statusEmoji(status)} size="pill" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{label ?? statusLabel(status)}</span>
    </span>
  )
}
