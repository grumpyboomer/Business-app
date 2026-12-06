import { useState, type ReactNode } from 'react'
import { EVENT_TYPE_LABEL } from '../../config/business'
import { emojiFor } from '../../lib/emoji'
import { isUrgent, timeLeftLabel, timeLeftSpoken, type HostRequestView } from '../../lib/owner'
import { formatSAR } from '../../lib/pricing'
import Avatar from '../Avatar'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import Emoji from '../ui/Emoji'
import SharedStatusPill from '../ui/StatusPill'

/** Building blocks for the demo host's screens (Today, Spaces, Requests, Earnings). Owner UX pass. */

const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' })

/** 'Thu 10 Dec' */
export const dayShort = (d: string) => fmt(d, { weekday: 'short', day: 'numeric', month: 'short' })
/** 'Thursday 10 December' */
export const dayLong = (d: string) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })
/** 'December' or 'December 2026' */
export const monthName = (ym: string, year = false) => fmt(`${ym}-01`, year ? { month: 'long', year: 'numeric' } : { month: 'long' })
export const monthShort = (ym: string) => fmt(`${ym}-01`, { month: 'short' }).slice(0, 3)

/** Today on this phone, 'YYYY-MM-DD' (local time). */
export function todayIso(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

/** 'Today', 'Tomorrow' or 'Thu 10 Dec'. */
export function whenLabel(d: string, today = todayIso()): string {
  if (d === today) return 'Today'
  const t = new Date(`${today}T00:00:00Z`)
  t.setUTCDate(t.getUTCDate() + 1)
  return d === t.toISOString().slice(0, 10) ? 'Tomorrow' : dayShort(d)
}

/** 'Noura Al-Harbi' → 'Noura H.' (how hosts see guests before a booking is confirmed). */
export function shortName(name: string): string {
  const [first, ...rest] = name.split(' ')
  const last = rest.join(' ').replace(/^Al-/, '')
  return last ? `${first} ${last[0]}.` : first
}
export const firstName = (name: string) => name.split(' ')[0]

export const timeRange = (r: Pick<HostRequestView, 'start' | 'end'>) => (r.end ? `${r.start}–${r.end}` : 'Full day')
export const lengthLabel = (r: Pick<HostRequestView, 'unit' | 'quantity'>) =>
  r.unit === 'day' ? `${r.quantity} day${r.quantity > 1 ? 's' : ''}` : `${r.quantity} hours`

// The owner's words for each request status, on the shared StatusPill (one look for every role).
// The owner is the one who must act on a pending request, so it shows the bell; Declined
// deliberately has no emoji.
const PILL: Record<HostRequestView['status'], [status: string, label: string]> = {
  pending: ['needs-answer', 'Needs answer'],
  confirmed: ['confirmed', 'Confirmed'],
  completed: ['completed', 'Completed'],
  declined: ['declined', 'Declined'],
}

/** A request's status as the owner reads it ('🔔 Needs answer', '✅ Confirmed', '🏁 Completed', 'Declined'). */
export function StatusPill({ status }: { status: HostRequestView['status'] }) {
  const [word, label] = PILL[status]
  return <SharedStatusPill status={word} label={label} className="whitespace-nowrap" />
}

/**
 * Time left to answer a pending request: '⏳ 22 h left' (neutral). At 6 hours or less it turns
 * amber (the shared wait tone) and says 'Only 3 h left', so the cue is in the words, not colour
 * alone. VoiceOver reads '3 hours left to answer'.
 */
export function TimeLeftPill({ hours }: { hours: number }) {
  const urgent = isUrgent(hours)
  return (
    <span className="inline-flex shrink-0">
      <span aria-hidden="true" className="inline-flex">
        <SharedStatusPill
          status="pending"
          tone={urgent ? 'wait' : 'done'}
          label={urgent && hours >= 1 ? `Only ${timeLeftLabel(hours)}` : timeLeftLabel(hours)}
          className="whitespace-nowrap tabular-nums"
        />
      </span>
      <span className="sr-only">{timeLeftSpoken(hours)}</span>
    </span>
  )
}

function Chevron() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0 text-slate">
      <path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** A request or booking in a list: guest, event and party size, when, and the host's payout. */
export function RequestRow({ r, onClick, today = todayIso() }: { r: HostRequestView; onClick: () => void; today?: string }) {
  const when = `${whenLabel(r.date, today)} · ${timeRange(r)}`
  const waiting = r.status === 'pending' && r.hoursLeft !== null
  const state = waiting ? `, ${timeLeftSpoken(r.hoursLeft!)}` : r.bucket === 'past' ? `, ${PILL[r.status][1]}` : ''
  return (
    <button
      type="button"
      onClick={onClick}
      className="focus-ring flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-ink/5"
      aria-label={`${shortName(r.guest.name)}, ${EVENT_TYPE_LABEL[r.event]}, ${r.guests} guests, ${when}, ${formatSAR(r.payout)} ${r.status === 'declined' ? 'it would have paid' : 'to you'}${state}`}
    >
      <Avatar seed={r.guest.name} gender={r.guest.gender} name={r.guest.name} size={44} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="truncate text-[17px] font-semibold leading-6 text-ink">{shortName(r.guest.name)}</span>
          {r.answeredNow && r.bucket === 'upcoming' && <span className="shrink-0 self-center rounded-full bg-mint px-2 text-[12px] font-bold leading-5 text-deep">New</span>}
          <span className={`ml-auto shrink-0 font-display text-[17px] font-bold tabular-nums ${r.status === 'declined' ? 'text-slate' : 'text-ink'}`}>
            {formatSAR(r.payout)}
          </span>
        </span>
        <span className="block truncate text-[15px] leading-5 text-ink">
          <Emoji char={emojiFor('event', r.event)} />
          {EVENT_TYPE_LABEL[r.event]} · {r.guests} guests
        </span>
        <span className="block truncate text-[15px] leading-5 text-slate tabular-nums">{when}</span>
        {(waiting || r.bucket === 'past') && (
          <span className="mt-1.5 flex">
            {waiting ? <TimeLeftPill hours={r.hoursLeft!} /> : <StatusPill status={r.status} />}
          </span>
        )}
      </span>
      <Chevron />
    </button>
  )
}

/** Calendar-style date tile: 'THU' over '10'. */
export function DateTile({ date, accent = false }: { date: string; accent?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`grid h-12 w-12 shrink-0 place-items-center rounded-[12px] leading-none ${accent ? 'bg-mint text-deep' : 'bg-ink/6 text-ink'}`}
    >
      <span className="pt-1 text-center">
        <span className="block text-[11px] font-bold uppercase tracking-[0.08em]">{fmt(date, { weekday: 'short' })}</span>
        <span className="mt-0.5 block font-display text-[20px] font-bold tabular-nums">{fmt(date, { day: 'numeric' })}</span>
      </span>
    </span>
  )
}

/** Section heading with an optional count and a trailing action ("See all"). */
export function SectionHead({ title, count, action }: { title: string; count?: number; action?: ReactNode }) {
  return (
    <div className="mb-2 flex min-h-11 items-end justify-between gap-3 px-1">
      <h2 className="flex items-center gap-2 font-display text-[20px] font-bold leading-7 text-ink">
        {title}
        {count !== undefined && count > 0 && (
          <span className="grid h-6 min-w-6 place-items-center rounded-full bg-mint px-1.5 font-body text-[13px] font-bold text-deep tabular-nums">{count}</span>
        )}
      </h2>
      {action}
    </div>
  )
}

/** A text action next to a section heading. */
export function TextAction({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="focus-ring -mr-2 min-h-11 rounded-full px-2 text-[17px] font-semibold text-accent">
      {children}
    </button>
  )
}

/**
 * "Not open in the preview" notice for features that need a real back office (bank changes,
 * document uploads, support chat). Returns the sheet to render and a function that opens it.
 */
export function useNotOpen(): { notice: ReactNode; show: (title: string, body?: string) => void } {
  const [open, setOpen] = useState<{ title: string; body?: string } | null>(null)
  const notice = (
    <Sheet
      open={open !== null}
      onClose={() => setOpen(null)}
      title={open?.title ?? 'Not open yet'}
      footer={
        <Button variant="secondary" block onClick={() => setOpen(null)}>
          OK
        </Button>
      }
    >
      <p className="pb-2 text-[17px] leading-6 text-ink">{open?.body ?? 'This isn’t open in the preview yet.'}</p>
      <p className="pb-2 text-[15px] leading-5 text-slate">The Masa7a team can help with it in the meantime.</p>
    </Sheet>
  )
  return { notice, show: (title, body) => setOpen({ title, body }) }
}

/** The four quick-action tile icons on Today. */
export function ActionIcon({ name }: { name: 'price' | 'calendar' | 'eye' | 'plus' }) {
  const d: Record<typeof name, ReactNode> = {
    price: <path d="M4 12.5V5a1 1 0 0 1 1-1h7.5L20 11.5 12.5 19 4 12.5Zm4.5-4h.01" />,
    calendar: <path d="M5 7h14v12H5zM5 10.5h14M9 4.5v4M15 4.5v4M10 14l4 3M14 14l-4 3" />,
    eye: <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />,
    plus: <path d="M12 5v14M5 12h14" />,
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {d[name]}
    </svg>
  )
}
