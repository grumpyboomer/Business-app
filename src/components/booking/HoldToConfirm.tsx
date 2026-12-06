import { animate, motion, useMotionValue, useTransform, type AnimationPlaybackControls } from 'motion/react'
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { haptic } from '../../lib/haptics'

/**
 * Press-and-hold "Confirm (demo)": a ring fills over 1.2 s while held, then a spinner for 0.8 s,
 * then a drawn check and onDone. Letting go early resets it. Keyboard: hold Space or Enter.
 * No Face ID glyph and no Apple look-alike (DECISION-BRIEF §4). `start()` lets the autopilot play it.
 */
export interface HoldToConfirmHandle {
  /** Plays the whole hold (used by the demo autopilot). Resolves when done. */
  start: () => Promise<void>
}

type Phase = 'idle' | 'holding' | 'processing' | 'done'
const HOLD_S = 1.2
const PROCESS_MS = 800

const HoldToConfirm = forwardRef<HoldToConfirmHandle, {
  label: string
  disabled?: boolean
  onDone: () => void
  onPhase?: (phase: Phase) => void
}>(function HoldToConfirm({ label, disabled = false, onDone, onPhase }, ref) {
  const [phase, setPhaseState] = useState<Phase>('idle')
  const progress = useMotionValue(0)
  const dash = useTransform(progress, (p) => `${p * 100} 100`)
  const anim = useRef<AnimationPlaybackControls | null>(null)
  const resolver = useRef<(() => void) | null>(null)
  const phaseRef = useRef<Phase>('idle')
  const timers = useRef<number[]>([])

  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p
    setPhaseState(p)
    onPhase?.(p)
  }, [onPhase])

  useEffect(() => () => {
    anim.current?.stop()
    timers.current.forEach(clearTimeout)
  }, [])

  const finish = useCallback(() => {
    setPhase('processing')
    timers.current.push(window.setTimeout(() => {
      setPhase('done')
      timers.current.push(window.setTimeout(() => {
        onDone()
        resolver.current?.()
        resolver.current = null
      }, 650))
    }, PROCESS_MS))
  }, [onDone, setPhase])

  const begin = useCallback(() => {
    if (disabled || phaseRef.current !== 'idle') return
    setPhase('holding')
    anim.current = animate(progress, 1, { duration: HOLD_S * (1 - progress.get()), ease: 'linear', onComplete: finish })
  }, [disabled, progress, finish, setPhase])

  const cancel = useCallback(() => {
    if (phaseRef.current !== 'holding') return
    anim.current?.stop()
    setPhase('idle')
    animate(progress, 0, { duration: 0.25, ease: 'easeOut' })
  }, [progress, setPhase])

  useImperativeHandle(ref, () => ({
    start: () => new Promise<void>((resolve) => {
      resolver.current = resolve
      begin()
    }),
  }), [begin])

  const busy = phase === 'processing' || phase === 'done'
  return (
    <div>
      <button
        ref={haptic.paySuccess}
        type="button"
        disabled={disabled}
        aria-label={`${label}. Press and hold to confirm.`}
        aria-describedby="hold-hint"
        onPointerDown={(e) => {
          if (e.button !== 0) return
          ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
          begin()
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
            e.preventDefault()
            begin()
          }
        }}
        onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && cancel()}
        className="btn-primary relative h-[56px] w-full touch-none select-none overflow-hidden text-[17px]"
        style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}
      >
        <span className="relative inline-flex items-center gap-3">
          <span className="relative inline-flex size-8 items-center justify-center" aria-hidden="true">
            <svg viewBox="0 0 36 36" className="absolute inset-0 size-8 -rotate-90">
              <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--sr-ink)" strokeOpacity=".18" strokeWidth="3" />
              {phase !== 'processing' && (
                <motion.circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--sr-ink)" strokeWidth="3" strokeLinecap="round" pathLength={100} style={{ strokeDasharray: dash }} />
              )}
              {phase === 'processing' && (
                <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--sr-ink)" strokeWidth="3" strokeLinecap="round" pathLength={100} strokeDasharray="28 72" className="hold-spin" />
              )}
            </svg>
            {phase === 'done' ? (
              <svg viewBox="0 0 20 20" className="relative size-5">
                <motion.path d="M4.5 10.5l3.6 3.6L15.5 6.5" fill="none" stroke="var(--sr-ink)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
                  initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, ease: 'easeOut' }} />
              </svg>
            ) : (
              <svg viewBox="0 0 20 20" className="relative size-4"><path d="M6 9V6.5a4 4 0 018 0V9M5 9h10v8H5z" fill="none" stroke="var(--sr-ink)" strokeWidth="1.8" strokeLinejoin="round" /></svg>
            )}
          </span>
          <span aria-live="polite">
            {phase === 'idle' && label}
            {phase === 'holding' && 'Keep holding…'}
            {phase === 'processing' && 'Confirming (demo, no real charge)'}
            {phase === 'done' && 'Confirmed'}
          </span>
        </span>
      </button>
      <p id="hold-hint" className={`mt-2 text-center text-[13px] text-slate ${busy ? 'invisible' : ''}`}>Press and hold for about a second</p>
      <style>{`@keyframes hold-spin{to{transform:rotate(360deg)}}.hold-spin{transform-origin:18px 18px;animation:hold-spin .8s linear infinite}`}</style>
    </div>
  )
})

export default HoldToConfirm
