import { motion } from 'motion/react'
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, type ReactNode } from 'react'
import { useReduceMotion } from '../shell/ReduceMotion'
import IconButton from '../ui/IconButton'

/**
 * Paged match deck (DECISION-BRIEF §3 b5). A swipe moves to the next match; it never throws a
 * card away (the expo audience wants to compare). Native horizontal scroll-snap, so it feels like
 * iOS paging; the next card peeks at the edge. Dots plus "1 / 4" above, and ‹ › buttons as the
 * swipe alternative (WCAG 2.5.7). Arrow keys work when the deck has focus.
 */
export interface MatchDeckHandle {
  goTo: (index: number) => void
  next: () => void
  prev: () => void
}

export interface MatchDeckProps {
  count: number
  active: number
  onActive: (index: number) => void
  /** Text for the polite status line, e.g. "Match 2 of 4, Corniche View Rooftop". */
  status: string
  /** Left of the counter and the ‹ › buttons, e.g. "3 spaces fit". */
  heading?: ReactNode
  /** Between the controls and the cards, e.g. the Must have and Shortlist pills. */
  toolbar?: ReactNode
  children: (index: number) => ReactNode
}

const MatchDeck = forwardRef<MatchDeckHandle, MatchDeckProps>(function MatchDeck({ count, active, onActive, status, heading, toolbar, children }, ref) {
  const scroller = useRef<HTMLDivElement>(null)
  const reduced = useReduceMotion()
  const activeRef = useRef(active)
  activeRef.current = active

  const goTo = useCallback(
    (i: number) => {
      const el = scroller.current
      const to = Math.max(0, Math.min(count - 1, i))
      const card = el?.children[to] as HTMLElement | undefined
      if (!el || !card) return
      const left = card.offsetLeft - (el.clientWidth - card.clientWidth) / 2
      el.scrollTo({ left, behavior: reduced ? 'auto' : 'smooth' })
      onActive(to)
    },
    [count, reduced, onActive],
  )

  useImperativeHandle(ref, () => ({
    goTo,
    next: () => goTo(activeRef.current + 1),
    prev: () => goTo(activeRef.current - 1),
  }), [goTo])

  // Keep the page index in step with the visitor's own swipes.
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const first = el.children[0] as HTMLElement | undefined
        if (!first) return
        const step = first.clientWidth + 12
        const i = Math.round(el.scrollLeft / step)
        if (i !== activeRef.current && i >= 0 && i < count) onActive(i)
      })
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [count, onActive])

  // On mount (e.g. coming Back from a space), show the remembered card without animating.
  useEffect(() => {
    const el = scroller.current
    const card = el?.children[active] as HTMLElement | undefined
    if (el && card && active > 0) el.scrollLeft = card.offsetLeft - (el.clientWidth - card.clientWidth) / 2
    // Only once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const single = count < 2
  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Spaces that fit your brief"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') goTo(active + 1)
        if (e.key === 'ArrowLeft') goTo(active - 1)
      }}
    >
      <div className="flex min-h-11 items-center gap-2 px-4">
        <div className="min-w-0 flex-1">{heading}</div>
        {!single && (
          <>
          <p className="font-display text-[15px] font-semibold tabular-nums text-ink" aria-hidden="true">
            {active + 1} / {count}
          </p>
          <IconButton label="Previous match" onClick={() => goTo(active - 1)} disabled={active === 0} tone="tint" className="disabled:opacity-35">
            <Chevron dir="left" />
          </IconButton>
          <IconButton label="Next match" onClick={() => goTo(active + 1)} disabled={active === count - 1} tone="tint" className="disabled:opacity-35">
            <Chevron dir="right" />
          </IconButton>
          </>
        )}
      </div>
      {toolbar}
      <motion.div
        ref={scroller}
        layoutScroll
        tabIndex={-1}
        className={`d-snap-x d-snap-center mt-2 gap-3 pb-2 ${single ? 'px-4' : 'px-[7%]'}`}
        style={{ scrollPaddingInline: single ? 16 : '7%' }}
      >
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className={`${single ? 'w-full' : 'w-[86%]'} shrink-0`}>
            {children(i)}
          </div>
        ))}
      </motion.div>
      {!single && (
        <div className="mt-1 flex justify-center">
          <Dots count={count} active={active} />
        </div>
      )}
      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>
    </div>
  )
})

export default MatchDeck

function Dots({ count, active }: { count: number; active: number }) {
  // Airbnb-style pill dots, at most 5 visible: the window slides with the active page.
  const max = 5
  const start = Math.max(0, Math.min(count - max, active - 2))
  const shown = Array.from({ length: Math.min(count, max) }, (_, k) => start + k)
  return (
    <div className="flex items-center gap-1.5" aria-hidden="true">
      {shown.map((i, k) => (
        <span
          key={i}
          className={`block size-2 rounded-full transition-transform duration-200 ${i === active ? 'scale-125 bg-accent' : 'bg-slate/35'} ${
            (k === 0 && start > 0) || (k === shown.length - 1 && start + max < count) ? 'scale-75' : ''
          }`}
        />
      ))}
    </div>
  )
}

export function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d={dir === 'left' ? 'M14.5 5.5L8 12l6.5 6.5' : 'M9.5 5.5L16 12l-6.5 6.5'}
        stroke="currentColor"
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
