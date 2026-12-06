import { Link } from 'react-router-dom'
import { getSpace } from '../../data/spaces'
import { getVendor } from '../../data/vendors'
import type { VendorType } from '../../data/vendorTypes'
import { dayLabel, hoursLeft, lastMessage, MASK_TOKEN, otherParty, replyDeadline, threadPath, unreadCount } from '../../lib/chat/rules'
import type { ChatCard, ChatRole, Message, Thread } from '../../lib/chat/types'
import { ROLE_EMOJI, VENDOR_EMOJI } from '../../lib/emoji'
import Avatar from '../Avatar'
import Emoji from '../ui/Emoji'
import StatusPill from '../ui/StatusPill'

/**
 * One person-to-person thread in the Chat inbox (CH-B, PM-HANDOFF §2.1): avatar, name and time,
 * a context line (role or vendor category with its emoji, then the space, ref or date), one or two
 * lines of the last message, an unread count and an optional status pill.
 * Businesses get a rounded-square avatar, people a circle.
 */
export default function ThreadRow({ thread, messages, viewer, now = new Date() }: {
  thread: Thread
  messages: Message[]
  viewer: ChatRole
  now?: Date
}) {
  const other = otherParty(thread, viewer)
  const last = lastMessage(thread.id, messages)
  const unread = unreadCount(thread, messages, viewer)
  const context = contextLine(thread, viewer)
  const pill = statusPill(thread, messages, viewer, now)
  const preview = previewText(last, viewer)
  const time = last ? timeLabel(last.at, now) : ''
  const business = other.role === 'vendor'

  return (
    <Link
      to={threadPath(viewer, thread.id)}
      className="focus-ring pressable flex gap-3 rounded-card px-4 py-3.5"
      aria-label={`${other.name}, ${context.text}. ${unread ? `${unread} unread. ` : ''}${preview}${pill ? `. ${pill.label}` : ''}`}
    >
      <Avatar
        seed={other.id}
        gender="male"
        name={other.name}
        kind="initials"
        size={48}
        className={business ? 'rounded-[14px]!' : ''}
      />
      <div className="min-w-0 flex-1" aria-hidden="true">
        <div className="flex items-baseline gap-2">
          <p className="min-w-0 flex-1 truncate font-display text-[17px] font-semibold leading-6 text-ink">{other.name}</p>
          <span className={`shrink-0 text-[14px] tabular-nums ${unread ? 'font-semibold text-accent' : 'text-slate'}`}>
            <bdi>{time}</bdi>
          </span>
        </div>
        <p className="truncate text-[14px] leading-5 text-slate">
          {context.emoji && <Emoji char={context.emoji} />}
          {context.text}
        </p>
        <div className="mt-0.5 flex items-start gap-2">
          <p dir="auto" className={`line-clamp-2 min-w-0 flex-1 text-[15px] leading-[21px] ${unread ? 'text-ink' : 'text-slate'}`}>
            {preview}
          </p>
          {unread > 0 && (
            <span className="mt-0.5 inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-accent px-1.5 text-[13px] font-bold tabular-nums text-paper dark:text-deep">
              {unread}
            </span>
          )}
        </div>
        {pill && <StatusPill status={pill.status} label={pill.label} className="mt-2" />}
      </div>
    </Link>
  )
}

const VENDOR_TYPE_WORD: Record<VendorType, string> = {
  printing: 'Printing',
  signage: 'Signs',
  branding: 'Branding',
  decor: 'Decor',
  flowers: 'Flowers',
  catering: 'Catering',
  coffee: 'Coffee',
  av: 'Sound and screens',
  lighting: 'Lighting',
  'photo-video': 'Photo and video',
  furniture: 'Furniture',
  cleaning: 'Cleaning',
  security: 'Security',
  entertainment: 'Entertainment',
}

/** "🔑 Host · Corniche View Rooftop", "🖨️ Printing · welcome signs", "🎈 Guest · question · Sat 26 Dec". */
export function contextLine(t: Thread, viewer: ChatRole): { emoji?: string; text: string } {
  const other = otherParty(t, viewer)
  const c = t.context
  const space = c.spaceId ? getSpace(c.spaceId)?.name : undefined
  const date = c.date ? dayLabel(c.date) : undefined
  const join = (...parts: (string | undefined | false | null)[]) => parts.filter(Boolean).join(' · ')
  if (other.role === 'vendor') {
    if (viewer === 'owner') return { emoji: ROLE_EMOJI.vendor, text: join('Vendor', c.bookingRef, c.serviceLabel ?? date) }
    const type = getVendor(other.id)?.types[0]
    const detail = c.serviceLabel ?? (c.guests ? `${c.guests} guests` : undefined)
    return type
      ? { emoji: VENDOR_EMOJI[type], text: join(VENDOR_TYPE_WORD[type], t.kind === 'enquiry' && 'question', detail) }
      : { emoji: ROLE_EMOJI.vendor, text: join('Vendor', detail) }
  }
  if (other.role === 'owner') {
    if (t.kind === 'enquiry') return { emoji: ROLE_EMOJI.owner, text: join('Host', 'question', space) }
    return { emoji: ROLE_EMOJI.owner, text: viewer === 'vendor' ? join('Host', c.bookingRef, space) : join('Host', space) }
  }
  // The other side is a renter.
  const word = viewer === 'owner' ? 'Guest' : 'Renter'
  if (t.kind === 'enquiry') return { emoji: ROLE_EMOJI.renter, text: join(word, 'question', date) }
  return { emoji: ROLE_EMOJI.renter, text: join(word, c.bookingRef, viewer === 'vendor' ? (c.serviceLabel ?? date) : date) }
}

/** Owner: "Reply within 23 h" on a guest's question. Vendor: "Quote needed". Renter: "Waiting to confirm". */
function statusPill(t: Thread, msgs: Message[], viewer: ChatRole, now: Date): { status: string; label: string } | null {
  if (viewer === 'renter') return t.status === 'requested' ? { status: 'requested', label: 'Waiting to confirm' } : null
  if (t.kind !== 'enquiry') return null
  const due = replyDeadline(t, msgs, viewer)
  if (!due) return null
  if (viewer === 'vendor') return { status: 'quote-needed', label: 'Quote needed' }
  return { status: 'needs-answer', label: `Reply within ${hoursLeft(due, now)} h` }
}

const CARD_WORDS: Record<ChatCard['type'], string> = {
  changeRequest: 'Change request',
  access: 'Access details',
  proof: 'Proof to check',
  availability: 'Availability',
  quote: 'Quote',
  offer: 'Offer',
}

function previewText(m: Message | undefined, viewer: ChatRole): string {
  if (!m) return 'No messages yet'
  const raw = m.text ?? (m.card ? ('title' in m.card ? m.card.title : CARD_WORDS[m.card.type]) : '')
  const text = raw.split(MASK_TOKEN).join('(hidden until booked)')
  return m.from === viewer ? `You: ${text}` : text
}

/** "10:42" today, "Yesterday", "Tue" this week, else "12 Dec". */
export function timeLabel(iso: string, now: Date = new Date()): string {
  const at = new Date(iso)
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOf(now) - startOf(at)) / 86_400_000)
  if (days <= 0) return at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  if (days === 1) return 'Yesterday'
  if (days < 7) return at.toLocaleDateString('en-GB', { weekday: 'short' })
  return at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
