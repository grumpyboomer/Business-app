import { Link } from 'react-router-dom'
import { OCCASIONS } from '../../config/occasions'
import { getSpace } from '../../data/spaces'
import { getVendor } from '../../data/vendors'
import { EVENT_EMOJI, STATUS_EMOJI, VENDOR_EMOJI } from '../../lib/emoji'
import { dayLabel } from '../../lib/chat/rules'
import type { ChatRole, Thread } from '../../lib/chat/types'
import type { VendorOrder } from '../../lib/vendorOrders'
import SpaceImage from '../SpaceImage'
import Emoji from '../ui/Emoji'
import Icon from '../ui/Icon'

/**
 * The pinned context bar of a thread (CH-C, PM-HANDOFF §2.3 rule 4): what the chat is about
 * (space photo or vendor tile, occasion, date, hours, guests) and a live status pill. Booked
 * threads link to the Pass (renter) or the Order (owner and vendor) instead of a pill.
 */

export function timeRange(start?: string, end?: string): string | null {
  if (!start) return null
  return end ? `${start}–${end}` : start
}

const STATUS_PILL: Record<Thread['status'], { label: string; emoji?: string; tone: string }> = {
  question: { label: 'Question', tone: 'bg-sky-tint' },
  requested: { label: 'Waiting to confirm', emoji: STATUS_EMOJI.requested, tone: 'bg-sky-tint' },
  confirmed: { label: 'Confirmed', emoji: STATUS_EMOJI.confirmed, tone: 'bg-mint-tint' },
  done: { label: 'Done', emoji: STATUS_EMOJI.done, tone: 'bg-ink/8' },
  closed: { label: 'Closed', tone: 'bg-ink/8' },
}

export function StatusPill({ status }: { status: Thread['status'] }) {
  const p = STATUS_PILL[status]
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 text-[14px] font-semibold text-ink ${p.tone}`}>
      <Emoji char={p.emoji} />
      {p.label}
    </span>
  )
}

export default function ContextBar({ thread, viewer, order, renterName }: { thread: Thread; viewer: ChatRole; order?: VendorOrder; renterName?: string }) {
  const c = thread.context
  const space = c.spaceId ? getSpace(c.spaceId) : undefined
  const occ = c.occasion ? OCCASIONS[c.occasion] : undefined
  const when = [c.date ? dayLabel(c.date) : 'Date not chosen', timeRange(c.startTime, c.endTime), c.guests ? `${c.guests} guests` : null].filter(Boolean).join(' · ')
  const vendorItem = order?.lines.map((l) => `${l.label} × ${l.qty}`).join(', ') ?? c.serviceLabel
  const vendorType = c.vendorId ? getVendor(c.vendorId)?.types[0] : undefined

  // Title and the second line, per thread kind and viewer (mocks 06, 08, 10, 11, 12, 15).
  let title: string
  let sub: React.ReactNode
  if (thread.kind === 'ownerVendor') {
    title = `Set-up · ${c.date ? dayLabel(c.date) : ''}${c.startTime ? `, ${c.startTime}` : ''}`
    sub = <><Emoji char={vendorType ? VENDOR_EMOJI[vendorType] : undefined} />{[vendorItem, renterName ? `${renterName.split(' ')[0]}’s booking` : null].filter(Boolean).join(' · ')}</>
  } else if (c.vendorId && viewer === 'renter' && thread.kind === 'booking') {
    title = vendorItem ?? 'Your order'
    sub = <><Emoji char={STATUS_PILL[thread.status].emoji} />{[STATUS_PILL[thread.status].label, c.date ? dayLabel(c.date) : null].filter(Boolean).join(' · ')}</>
  } else if (viewer === 'renter') {
    title = space?.name ?? occ?.label ?? 'Your event'
    sub = <><Emoji char={c.occasion ? EVENT_EMOJI[c.occasion as keyof typeof EVENT_EMOJI] : undefined} />{when}</>
    if (thread.kind === 'booking' && occ) {
      title = occ.label
    }
  } else {
    title = when
    sub = <><Emoji char={c.occasion ? EVENT_EMOJI[c.occasion as keyof typeof EVENT_EMOJI] : undefined} />{[occ?.label, c.serviceLabel ?? space?.name].filter(Boolean).join(' · ')}</>
  }

  const link =
    thread.kind === 'enquiry' || thread.status === 'question' || thread.status === 'requested'
      ? null
      : viewer === 'renter' && c.bookingRef
        ? { to: `/bookings/${c.bookingRef}`, label: c.vendorId ? 'Order' : 'Pass' }
        : viewer === 'vendor' && c.orderId
          ? { to: `/vendor/orders/${c.orderId}`, label: 'Order' }
          : viewer === 'owner' && c.orderId
            ? { to: `/owner/requests/vendor/${c.orderId}`, label: 'Order' }
            : null

  const vendorThumb = Boolean(c.vendorId) && (thread.kind === 'enquiry' ? !space || viewer === 'vendor' : viewer === 'renter')

  return (
    <section aria-label="What this chat is about" className="mx-4 mt-2 flex items-center gap-3 rounded-card border border-line bg-white p-3 shadow-[var(--shadow-1)]">
      {vendorThumb || !space ? (
        <span className="grid size-[52px] shrink-0 place-items-center rounded-[14px] bg-sky-tint text-ink" aria-hidden="true">
          <Icon name="compose" size={24} />
        </span>
      ) : (
        <SpaceImage space={space} kind="empty" compact className="size-[52px] shrink-0 rounded-[14px]" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-[17px] font-semibold leading-6 text-ink"><bdi>{title}</bdi></p>
        <p className="truncate text-[15px] leading-5 text-slate">{sub}</p>
      </div>
      {link ? (
        <Link to={link.to} className="focus-ring inline-flex min-h-11 shrink-0 items-center rounded-full px-2 text-[17px] font-semibold text-accent">
          {link.label}
        </Link>
      ) : (
        <StatusPill status={thread.status} />
      )}
    </section>
  )
}
