import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useTransform, type MotionValue } from 'motion/react'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { EVENT_TYPE_LABEL, type EventType } from '../config/business'
import type { AngleNumber, Space } from '../data/types'
import { spring } from '../lib/motion'
import { getAngle } from '../lib/photos'
import { useReduceMotion } from './shell/ReduceMotion'
import SpaceImage from './SpaceImage'

/**
 * The space page hero: one swipeable carousel of the space's photos where every photo that has an
 * AI set-up preview for the chosen event carries an empty / set-up compare handle (option B of the
 * 4 Dec redesign). This replaces the old separate "See it set up" gallery further down the page.
 *
 * - Swipe the photo to move between views (scroll snap). Only the white handle strip moves the
 *   divider (`touch-action: none` there), so swiping and comparing never fight.
 * - The divider position is shared by all photos, so swiping keeps the same split.
 * - The "✦ Set-up" toggle lives in the page's "Set up for" chip row (benchmark P1-2) and calls
 *   `toggleSetUp()` on the handle: off shows the plain empty photo, on shows the drag line with
 *   empty on the left and the set-up preview on the right. Turning it on fades the line in and
 *   glides the knob from the right edge to the middle in one smooth move (about 1 s, no overshoot;
 *   a real drag stops it; none under Reduce motion).
 * - A visually hidden range input per photo for VoiceOver and keyboards while it is on.
 * - A glass "1 / 4" counter bottom-right opens the page's All photos sheet (`onPhotos`); the dots
 *   are 24 × 44 buttons. One photo: no counter, no dots.
 * The caller positions the 360° chip over it.
 */
export interface HeroCompareHandle {
  /** Autopilot: go to the first photo with a set-up preview and play the reveal sweep. */
  showSetUp: () => Promise<void>
  /** The page's "✦ Set-up" chip: show or hide the drag line. */
  toggleSetUp: () => void
  /** Scroll to photo i (from the All photos sheet). */
  goTo: (i: number) => void
}

/** The hero's photo order: the hero angle first, then the rest (the All photos sheet uses it too). */
export function heroAngles(space: Space): AngleNumber[] {
  const hero = space.heroAngle ?? 1
  return space.photos.length ? [hero, ...space.photos.map((p) => p.n).filter((n) => n !== hero)] : [hero]
}

const HeroCompare = forwardRef<HeroCompareHandle, {
  space: Space
  event: EventType | null
  /** The "✦ Set-up" toggle: is the drag line showing. */
  on: boolean
  onToggle: (on: boolean) => void
  /** The angle on screen, for the share button below the hero. */
  onAngle?: (n: AngleNumber) => void
  pos?: MotionValue<number>
  /** The "1 / 4" counter was tapped: open All photos. */
  onPhotos?: () => void
}>(function HeroCompare({ space, event, on, onToggle, onAngle, pos: outerPos, onPhotos }, ref) {
  const reduced = useReduceMotion()
  const hero = space.heroAngle ?? 1
  const angles = heroAngles(space)
  const hasPreview = (n: AngleNumber) => Boolean(event && getAngle(space, n)?.previews[event])
  const [index, setIndex] = useState(0)
  const track = useRef<HTMLDivElement>(null)
  const ownPos = useMotionValue(50)
  const pos = outerPos ?? ownPos

  const go = (i: number, smooth = true) => {
    const el = track.current
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: smooth && !reduced ? 'smooth' : 'auto' })
  }
  // The drag demo: the handle appears at the right edge looking "held" and glides to the middle,
  // so people see how the line works.
  const [demoing, setDemoing] = useState(false)
  const demo = useRef<ReturnType<typeof animate> | null>(null)
  const stopDemo = () => {
    demo.current?.stop()
    demo.current = null
    setDemoing(false)
  }
  const sweep = () =>
    new Promise<void>((resolve) => {
      demo.current?.stop()
      if (reduced) {
        pos.set(50)
        return resolve()
      }
      pos.set(100)
      setDemoing(true)
      const done = () => {
        demo.current = null
        setDemoing(false)
        resolve()
      }
      // One smooth glide from the right edge to the middle, easing in and out, no overshoot.
      demo.current = animate(pos, [100, 50], {
        duration: 1.1,
        ease: [0.65, 0, 0.35, 1],
        onComplete: done,
        onStop: done,
      })
    })
  useEffect(() => () => demo.current?.stop(), [])

  useImperativeHandle(ref, () => ({
    showSetUp: async () => {
      const i = angles.findIndex(hasPreview)
      if (i < 0) return
      go(i)
      pos.set(100)
      onToggle(true)
      await new Promise((r) => setTimeout(r, i === index ? 80 : 450))
      await sweep()
    },
    toggleSetUp: () => toggle(),
    goTo: (i: number) => go(i, false),
  }))

  useEffect(() => onAngle?.(angles[index] ?? hero), [index]) // eslint-disable-line react-hooks/exhaustive-deps

  // A new event: stay on this photo if it has that set-up, else go to the first photo that does.
  const firstEvent = useRef(event)
  useEffect(() => {
    if (event === firstEvent.current) return
    firstEvent.current = event
    if (hasPreview(angles[index])) return
    const i = angles.findIndex(hasPreview)
    if (i >= 0) go(i)
  }, [event]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = () => {
    if (on) {
      stopDemo()
      return onToggle(false)
    }
    pos.set(100)
    onToggle(true)
    void sweep()
  }

  const label = event ? EVENT_TYPE_LABEL[event].toLowerCase() : 'event'
  return (
    <>
      <div
        ref={track}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [touch-action:pan-x_pan-y] [scrollbar-width:none]"
        aria-roledescription="carousel"
        aria-label={`Photos of ${space.name}, empty and set up`}
      >
        {angles.map((n, i) => (
          <div key={n} className="relative h-full w-full shrink-0 snap-center overflow-hidden" aria-roledescription="slide" aria-label={`${i + 1} of ${angles.length}`}>
            {hasPreview(n) && event ? (
              <CompareSlide space={space} angle={n} event={event} pos={pos} lazy={i > 0} label={label} on={on} demoing={demoing} onGrab={stopDemo} />
            ) : (
              <>
                <SpaceImage space={space} kind="empty" angle={n} lazy={i > 0} labelAt="right" className="h-full w-full" />
                {space.photos.length > 0 && event && (
                  <span className="pointer-events-none absolute right-3 rounded-full bg-deep/70 px-3 py-1 text-[12px] font-semibold text-paper" style={{ top: 'calc(var(--safe-top) + 62px)' }}>
                    Empty · no set-up preview of this view
                  </span>
                )}
              </>
            )}
          </div>
        ))}
      </div>
      {angles.length > 1 && (
        <div className="absolute bottom-3 left-1/2 flex h-11 -translate-x-1/2 items-center" role="group" aria-label="Choose photo">
          {angles.slice(0, 5).map((n, i) => (
            <button key={n} type="button" onClick={() => go(i)} aria-label={`Photo ${i + 1}`} aria-current={index === i ? 'true' : undefined} className="flex h-11 min-w-6 items-center justify-center px-[3px]">
              <motion.span layout transition={spring.snappy} className={`block h-1.5 rounded-full ${index === i ? 'w-5 bg-white' : 'w-1.5 bg-white/60'}`} />
            </button>
          ))}
        </div>
      )}
      {angles.length > 1 && onPhotos && (
        <button
          type="button"
          onClick={onPhotos}
          aria-label={`Photo ${index + 1} of ${angles.length}. See all photos`}
          className="glass focus-ring pressable absolute bottom-3 end-3 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3.5 text-[15px] font-semibold tabular-nums text-ink"
        >
          {index + 1} / {angles.length}
        </button>
      )}
    </>
  )
})

export default HeroCompare

function CompareSlide({ space, angle, event, pos, lazy, label, on, demoing, onGrab }: {
  space: Space
  angle: AngleNumber
  event: EventType
  pos: MotionValue<number>
  lazy: boolean
  label: string
  on: boolean
  /** The drag demo is playing: the knob looks held. */
  demoing: boolean
  /** A real drag stops the demo. */
  onGrab: () => void
}) {
  const clip = useTransform(pos, (p) => `inset(0 0 0 ${p}%)`)
  const left = useTransform(pos, (p) => `${p}%`)
  const [value, setValue] = useState(() => Math.round(pos.get()))
  useMotionValueEvent(pos, 'change', (v) => setValue(Math.round(v)))
  const box = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const reduced = useReduceMotion()

  const moveTo = (clientX: number) => {
    const r = box.current!.getBoundingClientRect()
    pos.set(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)))
  }

  return (
    <div ref={box} className="absolute inset-0 select-none" style={{ WebkitTouchCallout: 'none' }} onContextMenu={(e) => e.preventDefault()}>
      <SpaceImage space={space} kind="empty" angle={angle} lazy={lazy} className="absolute inset-0 h-full w-full" />
      {/* The set-up layer, line and label fade in and out (no fade under Reduce motion). */}
      <AnimatePresence>
      {on && (
      <motion.div
        key="compare"
        className="pointer-events-none absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduced ? 0 : 0.45, ease: 'easeOut' }}
      >
      <motion.div className="absolute inset-0" style={{ clipPath: clip }} aria-hidden="true">
        <SpaceImage space={space} kind="preview" angle={angle} event={event} lazy={lazy} mark={false} className="h-full w-full" />
      </motion.div>

      {/* Handle: a 44 pt strip around the divider is the only place that moves it. */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-auto absolute inset-y-0 w-11 -translate-x-1/2 cursor-ew-resize"
        style={{ left, touchAction: 'none' }}
        onPointerDown={(e) => {
          dragging.current = true
          onGrab()
          e.currentTarget.setPointerCapture(e.pointerId)
          e.stopPropagation()
        }}
        onPointerMove={(e) => dragging.current && moveTo(e.clientX)}
        onPointerUp={() => { dragging.current = false }}
        onPointerCancel={() => { dragging.current = false }}
      >
        <motion.div
          className="pointer-events-none absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white/90 shadow-[0_0_8px_rgb(0_0_0/.4)]"
          initial={reduced ? false : { scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.div
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          initial={reduced ? false : { scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.4, ease: [0.65, 0, 0.35, 1] }}
        >
          <div className={`flex size-11 items-center justify-center rounded-full bg-white text-deep shadow-2 transition-[box-shadow] duration-300 ease-in-out ${demoing ? 'ring-4 ring-mint/80' : 'ring-0 ring-mint/0'}`}>
            <svg width="22" height="22" viewBox="0 0 22 22"><path d="M8 6l-4 5 4 5M14 6l4 5-4 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
        </motion.div>
      </motion.div>

      <input
        type="range"
        min={0}
        max={100}
        value={100 - value}
        onChange={(e) => pos.set(100 - Number(e.target.value))}
        aria-label={`Compare empty and set up for ${label}`}
        aria-valuetext={`${100 - value}% set-up preview`}
        className="sr-only"
      />
      </motion.div>
      )}
      </AnimatePresence>
    </div>
  )
}
