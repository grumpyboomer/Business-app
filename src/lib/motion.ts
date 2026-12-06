import type { Transition } from 'motion/react'

/**
 * Motion tokens for the iPhone shell (agents/B-motion-leaders.md §4). Shared by every track:
 * import these instead of writing raw numbers. CSS twins live in styles/motion.css.
 *
 * Springs use Motion's duration + bounce model, which mirrors Apple's WWDC23 springs.
 * Under Reduce motion (OS setting or the /demo switch), use `fade` instead: <MotionConfig>
 * in the shell already turns transform animations off, so most components need nothing extra.
 */
export const spring = {
  /** Sheets settling, layout and height changes, the shared-photo morph. */
  smooth: { type: 'spring', visualDuration: 0.45, bounce: 0 },
  /** Buttons, chips, cards, banners. */
  snappy: { type: 'spring', visualDuration: 0.3, bounce: 0.15 },
  /** Rare delight only: pass drop, success check. */
  bouncy: { type: 'spring', visualDuration: 0.5, bounce: 0.3 },
  /** Release after a drag (Motion passes the gesture velocity in). */
  drag: { type: 'spring', visualDuration: 0.35, bounce: 0.1 },
} as const satisfies Record<string, Transition>

/** Durations in seconds (Motion) — the CSS variables in motion.css hold the same values in ms. */
export const duration = {
  instant: 0,
  micro: 0.12,
  fast: 0.18,
  base: 0.26,
  sheet: 0.5,
  celebrate: 1.2,
} as const

/** Cubic-bezier curves as Motion arrays. */
export const ease = {
  /** iOS sheet curve (Vaul / Ionic). */
  sheet: [0.32, 0.72, 0, 1],
  /** Strong ease-out for most enters and exits. */
  out: [0.23, 1, 0.32, 1],
  /** On-screen movement from A to B. */
  inOut: [0.65, 0, 0.35, 1],
} as const

/** The reduced-motion replacement for any slide, fling or morph: a short opacity fade. */
export const fade: Transition = { duration: duration.fast, ease: 'linear' }

/** Press feedback on every tappable item (Emil Kowalski, "7 tips"). */
export const press = { scale: 0.97 } as const

/** Default enter state. Never scale from 0. */
export const enterFrom = { opacity: 0, scale: 0.95, y: 8 } as const

/** Rubber-band feel when a drag goes past its limits. Tune on the device. */
export const dragElastic = 0.2

/** px/s: above this a flick commits or dismisses. */
export const flingVelocity = 500

/** Stagger between list items (seconds), for at most about 8 items. */
export const stagger = 0.04

/** The stack push/pop slide (StackOutlet and the edge swipe). */
export const stackTransition: Transition = { type: 'tween', duration: 0.42, ease: ease.sheet }
