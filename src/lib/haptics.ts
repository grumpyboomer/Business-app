import { hapticTrigger } from 'ios-haptics'

/**
 * Haptic ticks on iPhone (Safari 18+), feature-detected and always optional.
 *
 * How it works: ios-haptics lays a transparent <label> holding an `<input type=checkbox switch>`
 * over the element. A REAL tap on it toggles the switch, and iOS plays its switch haptic.
 * WebKit requires real user activation, so scripted taps (the demo autopilot) never buzz,
 * and the scripted trick was patched in iOS 26.5. Treat haptics as a bonus: every haptic
 * moment must also have a visual cue (press scale, tick, bounce).
 *
 * Use at about six moments only: tab tap, sheet detent snap, swipe commit, price tick,
 * pay success, pass added.
 *
 * Usage in React:  <button ref={hapticRef}>…</button>   (the element must allow a child overlay)
 */

/** True on iPhone/iPad Safari, where the switch trick can work. False on desktop and Android. */
export function hapticsSupported(): boolean {
  if (typeof navigator === 'undefined' || typeof document === 'undefined') return false
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  return ios
}

/**
 * Ref callback that arms an element for a haptic on real taps. Safe everywhere: does nothing
 * where haptics are not supported (the overlay would only add a label nobody needs).
 */
export function hapticRef(element: HTMLElement | null): void {
  if (!element || !hapticsSupported()) return
  hapticTrigger(element)
}

/**
 * The six haptic moments (UI-12, P2-2). Each is a stable ref callback that arms the element the
 * user taps for that moment: `<button ref={hapticPaySuccess}>Pay</button>` or `haptic.paySuccess(el)`.
 * On iPhone it is the switch haptic above. On Android phones (coarse pointer + navigator.vibrate)
 * a real tap plays a short vibration with the moment's own rhythm. Desktop: nothing.
 * Every moment still needs its visual cue; never rely on the haptic alone.
 */
export type HapticMoment = 'tab' | 'detent' | 'swipeCommit' | 'priceTick' | 'paySuccess' | 'passAdded'

/** Vibration rhythms in ms (Android only): ticks are short, the two successes are a double tap. */
export const HAPTIC_PATTERN: Record<HapticMoment, number | number[]> = {
  tab: 8,
  detent: 10,
  swipeCommit: 14,
  priceTick: 5,
  paySuccess: [14, 70, 20],
  passAdded: [10, 50, 10],
}

function vibrates(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function' &&
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches
  )
}

function arm(moment: HapticMoment) {
  return (element: HTMLElement | null): void => {
    if (!element) return
    if (hapticsSupported()) {
      hapticTrigger(element)
      return
    }
    if (!vibrates() || element.dataset.hapticMoment) return
    element.dataset.hapticMoment = moment
    element.addEventListener('click', () => navigator.vibrate(HAPTIC_PATTERN[moment]))
  }
}

/** Tab bar: a tab tap. */
export const hapticTab = arm('tab')
/** Sheet: the handle or detent control that snaps the sheet to a height. */
export const hapticDetent = arm('detent')
/** A swipe that commits (swipe to approve, swipe to delete). */
export const hapticSwipeCommit = arm('swipeCommit')
/** A price or count changes by one step (stepper, hours). */
export const hapticPriceTick = arm('priceTick')
/** The button that pays (the tap that ends in "Paid"). */
export const hapticPaySuccess = arm('paySuccess')
/** The button that adds the pass to the wallet or saves it. */
export const hapticPassAdded = arm('passAdded')

/** The six moments by name: `haptic.paySuccess(el)`. */
export const haptic = {
  tab: hapticTab,
  detent: hapticDetent,
  swipeCommit: hapticSwipeCommit,
  priceTick: hapticPriceTick,
  paySuccess: hapticPaySuccess,
  passAdded: hapticPassAdded,
} as const satisfies Record<HapticMoment, (element: HTMLElement | null) => void>
