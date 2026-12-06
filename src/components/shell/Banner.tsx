import { AnimatePresence, motion } from 'motion/react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { spring } from '../../lib/motion'

/**
 * In-app "push" banner (the web cannot show real iOS notifications in a demo). A glass card
 * drops from under the notch, hides after 4 s, can be swiped up, and opens `to` on tap.
 * Headed "Masa7a · now", like an iOS notification. Shared contract (docs/iphone/OWNERSHIP.md):
 *
 *   const banner = useBanner()
 *   banner.show({ title: 'Booking confirmed', body: 'The Rakah Warehouse · Thu 10 Dec', to: '/bookings' })
 *   banner.show({ title: 'Request approved', body: 'Noura H. · moved to Upcoming', icon: 'check',
 *                 action: { label: 'Undo', onPress: () => dispatch({ type: 'undoAnswer', id }) } })
 *
 * With an action (UI-5, P0-6) the banner stays 8 s instead of 4 s and shows the action as a
 * 44 px text button on the right; it runs once and hides the banner. The timer pauses while a
 * finger is on the banner, while it has keyboard focus and while a mouse hovers it.
 * No emoji in banners: the icon tile carries the meaning.
 */

export type BannerIcon = 'check' | 'bell' | 'ai' | 'calendar'

export interface BannerOptions {
  title: string
  body?: string
  /** Route opened when the banner is tapped. */
  to?: string
  icon?: BannerIcon
  /** Milliseconds before it hides. Default 4000, or 8000 with an action. */
  duration?: number
  /** One action on the right, usually Undo. Runs once, then the banner hides. */
  action?: { label: string; onPress: () => void }
}

/** How long a banner stays: its own duration, else 8 s with an action, else 4 s. */
export function bannerDuration(options: Pick<BannerOptions, 'duration' | 'action'>): number {
  return options.duration ?? (options.action ? 8000 : 4000)
}

/**
 * A timeout that can pause and resume with the time it had left. Every hold (touch, focus,
 * hover) pauses it; it runs again only when no hold is left.
 */
export function pausableTimer(onDone: () => void, ms: number, now: () => number = Date.now) {
  let left = ms
  let started = 0
  let handle: ReturnType<typeof setTimeout> | undefined
  const holds = new Set<string>()
  const run = () => {
    started = now()
    handle = setTimeout(onDone, left)
  }
  const stop = () => {
    if (handle === undefined) return
    clearTimeout(handle)
    handle = undefined
    left = Math.max(0, left - (now() - started))
  }
  run()
  return {
    hold(reason: string) {
      holds.add(reason)
      stop()
    },
    release(reason: string) {
      if (!holds.delete(reason) || holds.size > 0 || handle !== undefined) return
      run()
    },
    clear() {
      clearTimeout(handle)
      handle = undefined
      holds.clear()
    },
  }
}

interface BannerApi {
  show: (options: BannerOptions) => void
  hide: () => void
}

const BannerContext = createContext<BannerApi | null>(null)

export function useBanner(): BannerApi {
  const api = useContext(BannerContext)
  if (!api) throw new Error('useBanner must be used inside <BannerProvider>')
  return api
}

function Icon({ icon }: { icon: BannerIcon }) {
  const paths: Record<BannerIcon, ReactNode> = {
    check: <path d="M6 12.5l4 4 8-9" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />,
    bell: <path d="M12 4a5 5 0 0 0-5 5v3.5L5.5 16h13L17 12.5V9a5 5 0 0 0-5-5Zm-2 14a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="2" fill="none" strokeLinejoin="round" />,
    ai: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" fill="currentColor" />,
    calendar: <path d="M5 7h14v12H5zM5 10.5h14M9 4.5v4M15 4.5v4" stroke="currentColor" strokeWidth="2" fill="none" strokeLinejoin="round" />,
  }
  return (
    // Mint tint, not Aurora: the screen's one Aurora fill stays its main button (P1-10).
    <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-mint-tint text-ink" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 24 24">{paths[icon]}</svg>
    </span>
  )
}

export function BannerProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<(BannerOptions & { id: number }) | null>(null)
  const timer = useRef<ReturnType<typeof pausableTimer> | undefined>(undefined)
  const nextId = useRef(1)
  const acted = useRef(0)
  const navigate = useNavigate()

  const hide = useCallback(() => {
    timer.current?.clear()
    setCurrent(null)
  }, [])
  const show = useCallback((options: BannerOptions) => {
    timer.current?.clear()
    setCurrent({ ...options, id: nextId.current++ })
  }, [])

  useEffect(() => {
    if (!current) return
    const t = pausableTimer(() => setCurrent(null), bannerDuration(current))
    timer.current = t
    // A finger that lifts outside the banner (after a drag) still ends the touch hold.
    const up = () => t.release('touch')
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      t.clear()
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [current])

  const hold = (reason: string) => timer.current?.hold(reason)
  const release = (reason: string) => timer.current?.release(reason)

  const api = useMemo(() => ({ show, hide }), [show, hide])

  return (
    <BannerContext value={api}>
      {children}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[60] flex justify-center px-2" style={{ paddingTop: 'calc(var(--safe-top) + 6px)' }}>
        <div role="status" aria-live="polite" className="w-full max-w-[420px]">
          <AnimatePresence>
            {current && (
              <motion.div
                key={current.id}
                initial={{ y: -140, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -140, opacity: 0 }}
                transition={spring.snappy}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.6, bottom: 0.1 }}
                onDragEnd={(_, info) => {
                  if (info.offset.y < -30 || info.velocity.y < -300) hide()
                }}
                onPointerDown={() => hold('touch')}
                onPointerEnter={(e) => e.pointerType === 'mouse' && hold('hover')}
                onPointerLeave={(e) => e.pointerType === 'mouse' && release('hover')}
                // Keyboard focus only: a tap also focuses the button in some browsers and would hold it forever.
                onFocus={(e) => e.target.matches(':focus-visible') && hold('focus')}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) release('focus')
                }}
                className={`glass pointer-events-auto flex w-full items-center gap-3 rounded-[22px] p-3 text-left ${current.action ? 'pe-1.5' : ''}`}
              >
                <Icon icon={current.icon ?? 'bell'} />
                <button
                  type="button"
                  className="focus-ring min-w-0 flex-1 rounded-[12px] text-left"
                  onClick={() => {
                    hide()
                    if (current.to) navigate(current.to)
                  }}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate">Masa7a</span>
                    <span className="shrink-0 text-[12px] font-medium text-slate">now</span>
                  </span>
                  <span className="mt-0.5 block truncate text-[15px] font-semibold leading-5 text-ink">{current.title}</span>
                  {/* With an action the body may take a second line, so up to 40 characters always show in full. */}
                  {current.body && <span className={`block text-[14px] leading-5 text-slate ${current.action ? 'line-clamp-2' : 'truncate'}`}>{current.body}</span>}
                </button>
                {current.action && (
                  <button
                    type="button"
                    className="focus-ring min-h-11 min-w-11 shrink-0 self-center rounded-[12px] px-3 text-[15px] font-semibold text-accent"
                    onClick={() => {
                      // Runs once, even on a double tap during the exit animation.
                      if (acted.current === current.id) return
                      acted.current = current.id
                      hide()
                      current.action?.onPress()
                    }}
                  >
                    {current.action.label}
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </BannerContext>
  )
}
