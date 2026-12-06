import { AnimatePresence, motion } from 'motion/react'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { CANCELLATION_TERMS, DEPOSIT_HOLD, DEPOSIT_RELEASE_DAYS, SAMPLE_COORDINATOR } from '../../config/business'
import { OCCASIONS } from '../../config/occasions'
import type { Space } from '../../data/types'
import { getHouseRules, paymentMethodLabel } from '../../lib/checkout'
import type { ConfirmedBooking } from '../../lib/journey'
import { EVENT_EMOJI } from '../../lib/emoji'
import { spring } from '../../lib/motion'
import Emoji from '../ui/Emoji'
import { useReduceMotion } from '../shell/ReduceMotion'
import SpaceImage from '../SpaceImage'
import PassQr from './PassQr'
import { LIVE_CODE_SECONDS, liveWindow, passDate, passTimes, qrPayload } from './passData'

/**
 * The access pass (DECISION-BRIEF §1 #5, E §8): an event-ticket layout in Deep Ink with an
 * Aurora band, a real scannable QR (lean-qr) whose text says NOT VALID FOR ENTRY, a 15 s live
 * code ring, a sheen that follows the finger, and a flip to the details. Masa7a fonts and
 * colours; no Apple Wallet badge, icon or SF Pro.
 */
export interface PassCardHandle {
  flip: (toBack?: boolean) => void
}

const PassCard = forwardRef<PassCardHandle, {
  booking: ConfirmedBooking
  space: Space
  onScan: () => void
  /** The event is over: the code panel shows "Used" instead of a live QR. */
  used?: boolean
}>(function PassCard({ booking, space, onScan, used = false }, ref) {
  const reduced = useReduceMotion()
  const [back, setBack] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => ({ flip: (toBack) => setBack((b) => (toBack ?? !b)) }))

  // Sheen + small tilt that follow the finger (touch-drag). Off under Reduce motion.
  const onMove = (e: React.PointerEvent) => {
    if (reduced || !card.current) return
    const r = card.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    card.current.style.setProperty('--sheen-x', `${x * 100}%`)
    card.current.style.setProperty('--tilt-y', `${(x - 0.5) * 8}deg`)
    card.current.style.setProperty('--tilt-x', `${(0.5 - y) * 6}deg`)
  }
  const onLeave = () => {
    card.current?.style.setProperty('--tilt-x', '0deg')
    card.current?.style.setProperty('--tilt-y', '0deg')
    card.current?.style.removeProperty('--sheen-x')
  }

  const faces = (
    <>
      <Front booking={booking} space={space} onScan={onScan} onInfo={() => setBack(true)} used={used} />
      <Back booking={booking} space={space} onFlip={() => setBack(false)} />
    </>
  )

  return (
    <div className="mx-auto w-full max-w-[343px]" style={{ perspective: 1200 }}>
      <div
        ref={card}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className="pass-tilt relative"
      >
        {reduced ? (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={back ? 'back' : 'front'} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
              {back ? <Back booking={booking} space={space} onFlip={() => setBack(false)} /> : <Front booking={booking} space={space} onScan={onScan} onInfo={() => setBack(true)} used={used} />}
            </motion.div>
          </AnimatePresence>
        ) : (
          <motion.div
            className="pass-flip relative"
            animate={{ rotateY: back ? 180 : 0 }}
            transition={{ duration: 0.45, ease: [0.65, 0, 0.35, 1] }}
            style={{ transformStyle: 'preserve-3d' }}
          >
            {faces}
          </motion.div>
        )}
      </div>
      <style>{PASS_CSS}</style>
    </div>
  )
})

export default PassCard

function Front({ booking, space, onScan, onInfo, used }: { booking: ConfirmedBooking; space: Space; onScan: () => void; onInfo: () => void; used: boolean }) {
  const { start, end } = passTimes(booking)
  const live = useLiveCode()
  return (
    <article className="pass-face pass-card relative overflow-hidden rounded-[20px] border border-paper/10 bg-deep text-paper shadow-2" aria-label={`Access pass for ${space.name}`}>
      {/* Aurora band */}
      <div className="pass-band relative flex items-start justify-between gap-2 px-4 pb-3 pt-3.5 text-deep" style={{ background: 'var(--sr-gradient-aurora)' }}>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em]">Access pass</p>
          <p className="mt-1 font-display text-[15px] font-semibold tabular-nums">Ref {booking.reference}</p>
        </div>
        <div className="text-right">
          <p className="font-display text-[19px] font-bold leading-6 tabular-nums">{passDate(booking.date)}</p>
          <p className="font-display text-[15px] font-semibold tabular-nums">{start ?? 'Time TBC'}</p>
        </div>
        <span aria-hidden="true" className="pass-sheen pointer-events-none absolute inset-0" />
      </div>

      <div className="pass-guilloche relative px-4 pb-4 pt-3">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <img src="./logos/masa7a-lockup-horizontal-white.svg" alt="Masa7a" className="h-6" />
            <h2 className="mt-2 font-display text-[22px] font-bold leading-7 text-paper">{space.name}</h2>
            {/* What the event is (BK-C, P0-4): emoji beside the name, never in the band, QR or prices. */}
            {booking.occasion && OCCASIONS[booking.occasion] && (
              <p className="mt-0.5 text-[16px] font-semibold leading-6 text-paper">
                <Emoji char={EVENT_EMOJI[booking.occasion]} />
                {OCCASIONS[booking.occasion].label}
              </p>
            )}
            <p className="text-[14px] text-paper/75">{space.district} · {space.city}</p>
          </div>
          <div className="relative shrink-0">
            <SpaceImage space={space} kind="empty" compact className="size-[72px] rounded-xl" />
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-3 gap-2">
          <Field label="Time" value={start && end ? `${start}–${end}` : 'TBC'} />
          <Field label="Guests" value={String(booking.guests ?? '–')} />
          <Field label="Event" value={booking.track === 'professional' ? 'Business' : 'Private'} />
        </dl>
        <dl className="mt-2 grid grid-cols-2 gap-2">
          <Field label="Entry" value="Code 24 h before" />
          <Field label="Deposit" value={`SAR ${DEPOSIT_HOLD[booking.track].toLocaleString('en-US')} hold`} />
        </dl>

        {/* QR panel (a "used" stamp once the event is over) */}
        {used ? (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-paper/15 bg-paper/5 p-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mint/15 text-mint" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 10.5l3.2 3.2L15 7" /></svg>
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-mint">Used</p>
              <p className="text-[15px] font-semibold text-paper">Checked in on {passDate(booking.date).toLowerCase().replace(/^\w|\s\w/g, (c) => c.toUpperCase())}</p>
            </div>
          </div>
        ) : (
        <div className="mt-4 rounded-2xl bg-[var(--sr-white)] p-3 text-[var(--sr-ink)]">
          <motion.button
            type="button"
            onClick={onScan}
            whileTap={{ scale: 0.97 }}
            transition={spring.snappy}
            className="focus-ring relative mx-auto block w-[190px] rounded-xl"
            aria-label="Show the code full screen for scanning"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div key={live.window} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                <PassQr text={qrPayload(booking, space, live.window)} className="block w-full" label={`Entry code for ${booking.reference}`} />
              </motion.div>
            </AnimatePresence>
          </motion.button>
          <p className="mt-2 text-center text-[11px] font-bold uppercase tracking-[0.1em]">Show this code at the gate</p>
          <div className="mt-1.5 flex items-center justify-center gap-2 text-[12px] font-semibold">
            <LiveRing secs={live.secs} />
            <span className="tabular-nums" aria-live="off">Live code · refreshes in {live.secs} s</span>
          </div>
        </div>
        )}

        <div className="mt-3 flex items-end justify-between gap-2">
          <div className="min-w-0 text-[12px] leading-4 text-paper/75">
            <p className="font-semibold text-paper">Agreement signed with OTP</p>
            <p>Paid with {paymentMethodLabel(booking.paymentMethod)}</p>
          </div>
          <button type="button" onClick={onInfo} aria-label="Pass details" className="focus-ring pressable inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-paper/10 text-paper">
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10 9v5M10 6.2v.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
        </div>
      </div>
    </article>
  )
}

function Back({ booking, space, onFlip }: { booking: ConfirmedBooking; space: Space; onFlip: () => void }) {
  const reveal = useAddressCountdown(booking)
  return (
    <article className="pass-face pass-back absolute inset-0 overflow-y-auto rounded-[20px] bg-deep p-4 text-paper shadow-2 [scrollbar-width:none]" aria-label="Pass details">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-mint">Pass details</p>
        <button type="button" onClick={onFlip} className="focus-ring pressable min-h-11 rounded-full bg-paper/10 px-4 text-[14px] font-semibold">Done</button>
      </div>
      <dl className="mt-2 space-y-3 text-[14px] leading-5">
        <BackRow label="Event type">{booking.track === 'professional' ? 'Business event' : 'Private event'}</BackRow>
        <BackRow label="Address">{space.district}, {space.city}. {reveal}</BackRow>
        <BackRow label="How entry works">Show this code at the gate. The host checks it against the same reference.</BackRow>
        <BackRow label="House rules">{getHouseRules(space.capacity).map((r) => r.title).join(' · ')}</BackRow>
        <BackRow label="Cancellation">{CANCELLATION_TERMS.join(' · ')}</BackRow>
        <BackRow label="Deposit">SAR {DEPOSIT_HOLD[booking.track].toLocaleString('en-US')} hold, released within {DEPOSIT_RELEASE_DAYS} days after clean check-out photos.</BackRow>
        <BackRow label="Host and help">{SAMPLE_COORDINATOR.name} · {SAMPLE_COORDINATOR.hours}</BackRow>
        <BackRow label="Your data">Nafath details are used for this booking only, under the PDPL.</BackRow>
      </dl>
    </article>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-paper/60">{label}</dt>
      <dd className="truncate text-[15px] font-semibold tabular-nums text-paper">{value}</dd>
    </div>
  )
}

function BackRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-paper/60">{label}</dt>
      <dd className="text-paper/90">{children}</dd>
    </div>
  )
}

function LiveRing({ secs }: { secs: number }) {
  return (
    <svg viewBox="0 0 20 20" className="size-5 -rotate-90" aria-hidden="true">
      <circle cx="10" cy="10" r="8" fill="none" stroke="var(--sr-line)" strokeWidth="2.5" />
      <circle cx="10" cy="10" r="8" fill="none" stroke="var(--sr-deep-mint)" strokeWidth="2.5" strokeLinecap="round" pathLength={100}
        strokeDasharray={`${(secs / LIVE_CODE_SECONDS) * 100} 100`} style={{ transition: 'stroke-dasharray 1s linear' }} />
    </svg>
  )
}

/** The current live window and the seconds left in it (ticks every second). */
export function useLiveCode() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [])
  const window_ = liveWindow(now)
  const secs = LIVE_CODE_SECONDS - Math.floor((now / 1000) % LIVE_CODE_SECONDS)
  return { window: window_, secs }
}

/** "Exact street and gate code appear in 3 days 4 h" until 24 h before, then where to find it. */
function useAddressCountdown(b: ConfirmedBooking): string {
  if (!b.date || !b.startTime) return 'Exact street appears 24 hours before.'
  const start = new Date(`${b.date}T${b.startTime}:00`).getTime()
  const ms = start - 24 * 3600 * 1000 - Date.now()
  if (ms <= 0) return 'The exact address and gate code are in your messages from the host.'
  const days = Math.floor(ms / 86400000)
  const hours = Math.floor((ms % 86400000) / 3600000)
  return `Exact street and gate code appear in ${days ? `${days} d ` : ''}${hours} h (24 hours before).`
}

const PASS_CSS = `
.pass-tilt { transform: rotateX(var(--tilt-x, 0deg)) rotateY(var(--tilt-y, 0deg)); transition: transform 300ms var(--ease-out); }
.pass-face { backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.pass-back { transform: rotateY(180deg); }
.pass-sheen {
  background: linear-gradient(115deg, transparent 35%, color-mix(in srgb, var(--sr-white) 55%, transparent) 50%, transparent 65%);
  background-size: 250% 100%;
  background-position: var(--sheen-x, 120%) 0;
  animation: pass-sheen 4s var(--ease-in-out) infinite;
  mix-blend-mode: soft-light;
}
.pass-tilt:hover .pass-sheen, .pass-tilt:active .pass-sheen { animation-play-state: paused; }
@keyframes pass-sheen { 0%, 55% { background-position: 120% 0; } 100% { background-position: -20% 0; } }
.pass-guilloche {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='40'%3E%3Ctext x='0' y='24' font-family='sans-serif' font-size='9' font-weight='700' fill='white' fill-opacity='0.03' letter-spacing='2'%3EMASA7A %C2%B7 MASA7A %C2%B7%3C/text%3E%3C/svg%3E");
}
html[data-reduce-motion] .pass-tilt { transform: none; }
html[data-reduce-motion] .pass-sheen { animation: none; background-position: 120% 0; }
`
