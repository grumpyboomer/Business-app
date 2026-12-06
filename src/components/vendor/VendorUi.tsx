import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { getSpace } from '../../data/spaces'
import { DEMO_VENDOR_ID, getVendor, vendorName } from '../../data/vendors'
import { VENDOR_EMOJI } from '../../lib/emoji'
import { formatSAR } from '../../lib/pricing'
import {
  TRACKER_STEPS,
  effectiveTimeline,
  hasTracker,
  occasionLabel,
  orderRenterTotal,
  orderVendorTotal,
  statusPill,
  trackerStep,
  type Actor,
  type VendorAction,
  type VendorOrder,
} from '../../lib/vendorOrders'
import { useJourney } from '../../state/JourneyContext'
import Emoji from '../ui/Emoji'
import StatusPill from '../ui/StatusPill'
import { todayIso, whenLabel } from '../owner/HostUi'

/**
 * Shared pieces of the vendor screens (vendor accounts, 4 Dec 2026), also used where the renter
 * and the owner see a vendor's part of a booking. Every status pill carries text; emoji are
 * decorative (aria-hidden) and come from lib/emoji.ts.
 */

/** A vendor order's status in the shared pill: emoji and tone follow who is looking (lib/vendorOrders.ts statusPill). */
export function OrderPill({ order, viewer }: { order: VendorOrder; viewer: Actor }) {
  const { status, label, tone } = statusPill(order, viewer)
  return <StatusPill status={status} label={label} tone={tone} className="text-[13px]" />
}

function Chevron() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0 text-slate">
      <path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** The space's first photo as a square thumbnail (concept image, decorative: the name is beside it). */
export function SpaceThumb({ spaceId, size = 44 }: { spaceId: string; size?: number }) {
  return (
    <img
      src={`./spaces/${spaceId}/empty-1.jpg`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      className="shrink-0 rounded-[12px] bg-ink/8 object-cover"
      style={{ width: size, height: size }}
    />
  )
}

/** A vendor's category emoji on a tinted tile (where the renter and the owner see a vendor). */
export function VendorTile({ vendorId, size = 44 }: { vendorId: string; size?: number }) {
  const type = getVendor(vendorId)?.types[0]
  return (
    <span className="grid shrink-0 place-items-center rounded-[12px] bg-mint-tint text-[22px]" style={{ width: size, height: size }} aria-hidden="true">
      <Emoji char={type ? VENDOR_EMOJI[type] : undefined} className="!me-0" />
    </span>
  )
}

/** One vendor order in a list. The vendor sees the space and its pay; the renter sees the vendor and its price; the owner sees no prices. */
export function OrderRow({ order, viewer, onClick, today = todayIso(), meta }: { order: VendorOrder; viewer: Actor; onClick: () => void; today?: string; meta?: ReactNode }) {
  const space = getSpace(order.spaceId)
  const title = viewer === 'vendor' ? (space?.name ?? 'Space') : vendorName(order.vendorId)
  const amount = viewer === 'vendor' ? orderVendorTotal(order) : viewer === 'owner' ? 0 : orderRenterTotal(order)
  const when = `${whenLabel(order.date, today)} · arrive ${order.suggestedArrive ?? order.timeline.vendorArrive}`
  return (
    <button
      type="button"
      onClick={onClick}
      className="focus-ring flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-ink/5"
    >
      {viewer === 'vendor' ? <SpaceThumb spaceId={order.spaceId} /> : <VendorTile vendorId={order.vendorId} />}
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="truncate text-[17px] font-semibold leading-6 text-ink">{title}</span>
          {amount > 0 && <span className="ml-auto shrink-0 font-display text-[17px] font-bold tabular-nums text-ink">{formatSAR(amount)}</span>}
        </span>
        <span className="block truncate text-[15px] leading-5 text-ink">
          {occasionLabel(order)}
          {order.guests ? ` · ${order.guests} guests` : ''}
        </span>
        <span className="block truncate text-[15px] leading-5 text-slate tabular-nums">{when}</span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <OrderPill order={order} viewer={viewer} />
          {meta}
        </span>
      </span>
      <Chevron />
    </button>
  )
}

/**
 * The five delivery steps: Accepted, Host OK, On the way, Set up, Packed down. Done steps are
 * filled, the next one is ringed. A list for VoiceOver ("Step 2 of 5, Host OK, done").
 */
export function StepTracker({ order, className = '' }: { order: Pick<VendorOrder, 'status' | 'history'>; className?: string }) {
  if (!hasTracker(order)) return null
  const step = trackerStep(order)
  const n = TRACKER_STEPS.length
  return (
    <ol role="list" aria-label="Progress" className={`grid grid-cols-5 ${className}`}>
      {TRACKER_STEPS.map((s, i) => {
        const done = i < step
        const next = i === step
        return (
          <li key={s.label} role="listitem" className="relative flex flex-col items-center text-center">
            <span className="sr-only">{`Step ${i + 1} of ${n}, ${s.label}, ${done ? 'done' : next ? 'next' : 'to do'}`}</span>
            <span className="relative flex h-4 w-full items-center justify-center" aria-hidden="true">
              {i > 0 && <span className={`absolute left-0 right-1/2 top-1/2 h-0.5 -translate-y-1/2 ${i <= step ? 'bg-accent' : 'bg-line'}`} />}
              {i < n - 1 && <span className={`absolute left-1/2 right-0 top-1/2 h-0.5 -translate-y-1/2 ${i < step ? 'bg-accent' : 'bg-line'}`} />}
              <span
                className={`relative rounded-full transition-colors duration-300 ${done ? 'size-3.5 bg-accent' : next ? 'size-3.5 border-2 border-accent bg-white' : 'size-2.5 bg-line'}`}
              />
            </span>
            <span aria-hidden="true" className={`mt-1.5 text-[12px] font-semibold leading-[15px] ${done || next ? 'text-ink' : 'text-slate'}`}>
              <span className="block text-[15px] leading-5">
                <Emoji char={s.emoji} className="!me-0" />
              </span>
              {s.label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** Re-renders every `ms` so countdowns and "today" stay current (the demo app may stay open for hours). */
export function useNow(ms = 30_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

/** "in 1 h 40 min", "now" or "38 min late" for an arrival at `date` `time` on the phone's clock. */
export function arrivalCountdown(date: string, time: string, now: Date): { text: string; late: boolean } {
  const at = new Date(`${date}T${time}:00`)
  const mins = Math.round((at.getTime() - now.getTime()) / 60000)
  const span = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`)
  if (Math.abs(mins) <= 5) return { text: 'now', late: false }
  return mins > 0 ? { text: `in ${span(mins)}`, late: false } : { text: `${span(-mins)} late`, late: true }
}

/**
 * Today's job: arrival and countdown, the space, the tracker and a slot for the next-step button.
 * Tapping the top part opens the order.
 */
export function JobCard({ order, now, onOpen, children }: { order: VendorOrder; now: Date; onOpen: () => void; children?: ReactNode }) {
  const space = getSpace(order.spaceId)
  const t = effectiveTimeline(order)
  const cd = arrivalCountdown(order.date, t.vendorArrive, now)
  return (
    <article className="card mx-4 overflow-hidden" aria-label={`Today’s job at ${space?.name ?? 'the space'}`}>
      <button type="button" onClick={onOpen} className="focus-ring block w-full px-4 pb-3 pt-4 text-left transition-colors active:bg-ink/5">
        <span className="flex items-baseline justify-between gap-3">
          <span className="font-display text-[22px] font-bold leading-7 tabular-nums text-ink">Arrive {t.vendorArrive}</span>
          {order.status === 'access-approved' ? (
            <span className={`shrink-0 text-[15px] font-semibold tabular-nums ${cd.late ? 'text-[#9A5B00] dark:text-[#FFD48A]' : 'text-accent'}`}>{cd.text}</span>
          ) : (
            <OrderPill order={order} viewer="vendor" />
          )}
        </span>
        <span className="mt-3 flex items-center gap-3">
          <SpaceThumb spaceId={order.spaceId} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[17px] font-semibold leading-6 text-ink">{space?.name ?? 'Space'}</span>
            <span className="block truncate text-[15px] leading-5 text-slate">
              {occasionLabel(order)}
              {order.guests ? ` · ${order.guests} guests` : ''}
              {space ? ` · ${space.city}` : ''}
            </span>
          </span>
          <Chevron />
        </span>
        <StepTracker order={order} className="mt-4" />
      </button>
      {children && <div className="border-t border-line px-4 pb-4 pt-3">{children}</div>}
    </article>
  )
}

/** The event-day timeline of one order: vendor arrives, set-up done, guests arrive, event ends, packed down. */
export function OrderTimeline({ order }: { order: VendorOrder }) {
  const t = effectiveTimeline(order)
  const suggested = order.ownerAccess === 'changed' && !!order.suggestedArrive
  const rows: [string, string, boolean][] = [
    [suggested ? `${t.vendorArrive} (new)` : t.vendorArrive, `${vendorName(order.vendorId)} arrives`, true],
    [t.setupDoneBy, 'Set-up done', false],
    [t.guestsArrive, 'Guests arrive', true],
    [t.eventEnds, 'Event ends', false],
    [t.packDownBy, 'Packed down and gone', false],
  ]
  return (
    <ol className="relative">
      {rows.map(([time, label, strong], i) => (
        <li key={label} className="flex min-h-11 items-center gap-3">
          <span className="relative flex w-3 justify-center self-stretch" aria-hidden="true">
            {i > 0 && <span className="absolute top-0 h-1/2 w-px bg-line" />}
            {i < rows.length - 1 && <span className="absolute bottom-0 h-1/2 w-px bg-line" />}
            <span className={`relative mt-auto mb-auto size-2.5 rounded-full ${strong ? 'bg-accent' : 'border border-line bg-white'}`} />
          </span>
          <span className="w-[92px] shrink-0 font-semibold tabular-nums text-ink">{time}</span>
          <span className="text-[15px] text-ink">{label}</span>
        </li>
      ))}
    </ol>
  )
}

/** Key–value line in a detail card. */
export function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-start justify-between gap-4 px-4 py-3">
      <span className="min-w-0 flex-1 text-[15px] text-slate">{label}</span>
      <span className="max-w-[60%] shrink-0 text-right text-[15px] font-semibold text-ink">{children}</span>
    </div>
  )
}

/** The demo vendor's orders, and a way to act on any order as any actor. */
export function useVendorOrders(vendorId: string = DEMO_VENDOR_ID) {
  const { state, dispatch } = useJourney()
  const all = state.vendor.orders
  const mine = useMemo(() => all.filter((o) => o.vendorId === vendorId).sort((a, b) => a.date.localeCompare(b.date) || a.timeline.vendorArrive.localeCompare(b.timeline.vendorArrive)), [all, vendorId])
  const act = (orderId: string, action: VendorAction, by: Actor, extra: { price?: number; arrive?: string; photo?: string; reason?: string; note?: string } = {}) =>
    dispatch({ type: 'vendorAction', orderId, action, ctx: { by, at: new Date().toISOString(), ...extra } })
  const undo = (orderId: string) => dispatch({ type: 'vendorUndo', orderId })
  return { state, dispatch, all, mine, act, undo }
}
