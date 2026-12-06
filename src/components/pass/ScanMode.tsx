import { motion, type PanInfo } from 'motion/react'
import { useEffect, useRef } from 'react'
import type { Space } from '../../data/types'
import type { ConfirmedBooking } from '../../lib/journey'
import { spring } from '../../lib/motion'
import { useReduceMotion } from '../shell/ReduceMotion'
import { useLiveCode } from './PassCard'
import PassQr from './PassQr'
import { qrPayload } from './passData'

/**
 * Scan mode (E §8): a true-white full-screen code at 80% width, Wake Lock while it is open
 * (where the browser allows it), "Turn brightness up for scanning". Close or swipe down.
 * Web pages cannot raise the screen brightness, so we only ask.
 */
export default function ScanMode({ booking, space, onClose }: { booking: ConfirmedBooking; space: Space; onClose: () => void }) {
  const reduced = useReduceMotion()
  const live = useLiveCode()
  const close = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinel> } }
    nav.wakeLock?.request('screen').then((l) => {
      if (cancelled) void l.release()
      else lock = l
    }).catch(() => {})
    close.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      cancelled = true
      void lock?.release()
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 600) onClose()
  }

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Entry code, full screen"
      className="fixed inset-0 z-[80] flex flex-col items-center bg-[var(--sr-white)] px-6 text-[var(--sr-ink)]"
      style={{ paddingTop: 'calc(var(--safe-top) + 12px)', paddingBottom: 'calc(var(--safe-bottom) + 16px)' }}
      initial={reduced ? { opacity: 0 } : { y: '100%' }}
      animate={reduced ? { opacity: 1 } : { y: 0 }}
      exit={reduced ? { opacity: 0 } : { y: '100%' }}
      transition={reduced ? { duration: 0.15 } : spring.smooth}
      drag={reduced ? false : 'y'}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 0.6 }}
      onDragEnd={onDragEnd}
    >
      <span aria-hidden="true" className="mt-1 h-1.5 w-10 rounded-full bg-[var(--sr-ink)]/20" />
      <div className="flex w-full items-center justify-between pt-2">
        <p className="text-[13px] font-semibold uppercase tracking-[0.1em]">Access pass</p>
        <button ref={close} type="button" onClick={onClose} className="focus-ring min-h-11 rounded-full bg-[var(--sr-ink)]/5 px-4 text-[15px] font-semibold">Close</button>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center">
        <p className="font-display text-[22px] font-bold">{space.name}</p>
        <p className="text-[15px] tabular-nums">{booking.reference}</p>
        <div className="mt-5 w-[80vw] max-w-[340px]">
          <PassQr text={qrPayload(booking, space, live.window)} className="block w-full" label={`Entry code for ${booking.reference}`} />
        </div>
        <p className="mt-4 text-[13px] font-bold uppercase tracking-[0.1em]">Show this code at the gate</p>
        <p className="mt-1 text-[14px] tabular-nums">Live code refreshes in {live.secs} s</p>
      </div>
      <p className="text-center text-[15px]">Turn brightness up for scanning. The screen stays awake while this is open.</p>
    </motion.div>
  )
}
