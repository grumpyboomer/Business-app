import { isDemoStepRegistered, runDemoStep, waitForDemoStep, DEMO_STEP_ROUTES, type DemoStepId } from './bus'

/**
 * The autopilot's hands (Autopilot v2, 5 Dec 2026). The script in lib/demo/autopilot.ts drives
 * the real screens through these helpers instead of fixed timings:
 *
 * - `find` waits until an element with that accessible name is on screen (never a fixed sleep);
 * - `tap` scrolls it into view, shows a tap ring where a finger would land, then clicks it;
 * - `step` plays one of the screens' own bus steps (lib/demo/bus.ts) for the rich animations.
 *
 * Clicks are synthetic (`el.click()`), so they never count as a visitor's tap: only a trusted
 * pointerdown or key press stops the autopilot (AppShell, AutopilotPill). Every wait ends at once
 * when the run is stopped, by throwing `Stopped`.
 */

/** Thrown by every director wait once the run is stopped. */
export class Stopped extends Error {
  constructor() {
    super('Autopilot stopped')
    this.name = 'Stopped'
  }
}

/** Thrown when a screen never shows what a beat needs; the beat is skipped, the run goes on. */
/**
 * How long a step waits for its screen, target or bus step before it counts as missed. 8 s
 * (6 Dec 2026): on a slow first load a screen can take a few seconds to draw; it is a cap, not a sleep.
 */
export const WAIT_MS = 8000

export class Missed extends Error {
  constructor(what: string) {
    super(`not on screen: ${what}`)
    this.name = 'Missed'
  }
}

export type Target = RegExp | string

export interface FindOptions {
  /** Only inside this CSS selector (e.g. the tab bar). */
  within?: string
  /** Which elements count; default: anything tappable. */
  selector?: string
  /** How long to wait for it (ms). Default WAIT_MS (8 s). */
  timeout?: number
  /** Take the first match in the page instead of the topmost one. */
  first?: boolean
  /** reveal: stop waiting for a scroll to settle at this performance.now() time (schedule mode). */
  deadline?: number
}

export interface DirectorDeps {
  signal: AbortSignal
  navigate: (to: string, how: 'push' | 'tab', state?: Record<string, unknown>) => void
  back: () => void
  /** Show the tap ring (off in tests). Default true. */
  ripple?: boolean
}

export interface Director {
  readonly signal: AbortSignal
  wait(ms: number): Promise<void>
  until(test: () => boolean, what: string, timeout?: number): Promise<void>
  find(target: Target, options?: FindOptions): Promise<HTMLElement>
  has(target: Target, options?: FindOptions): boolean
  tap(target: Target | HTMLElement, options?: FindOptions): Promise<HTMLElement>
  reveal(target: Target | HTMLElement, options?: FindOptions): Promise<HTMLElement>
  type(text: string, options?: { perChar?: number }): Promise<void>
  /** Shows the tap ring on an element without clicking it, then waits `holdMs` (default 130). */
  ring(el: HTMLElement, holdMs?: number): Promise<void>
  go(to: string, how?: 'push' | 'tab', state?: Record<string, unknown>): Promise<void>
  back(): Promise<void>
  path(): string
  step(id: DemoStepId): Promise<void>
}

const TAPPABLE = 'button, a[href], [role="button"], [role="tab"], [role="link"], [role="radio"], [role="option"], [role="menuitem"]'

/** The name a screen reader would read: aria-label, else aria-labelledby, else the text. */
export function accessibleName(el: Element): string {
  const label = el.getAttribute('aria-label')
  if (label) return label.trim()
  const by = el.getAttribute('aria-labelledby')
  if (by) {
    const text = by
      .split(/\s+/)
      .map((id) => el.ownerDocument.getElementById(id)?.textContent ?? '')
      .join(' ')
    if (text.trim()) return text.replace(/\s+/g, ' ').trim()
  }
  return (el.textContent ?? '').replace(/\s+/g, ' ').trim()
}

const matches = (name: string, target: Target) => (typeof target === 'string' ? name === target : target.test(name))

/** On screen for a person: laid out, not behind an inactive page or aria-hidden, not invisible. */
function shown(el: HTMLElement): boolean {
  if (!el.isConnected || el.getClientRects().length === 0) return false
  if (el.closest('[inert], [aria-hidden="true"]')) return false
  const style = getComputedStyle(el)
  return style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.05
}

/** True when nothing else (a sheet, a backdrop) sits on top of the element's centre. */
function onTop(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect()
  const x = r.left + r.width / 2
  const y = r.top + r.height / 2
  if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return true // off screen: scroll decides
  const hit = el.ownerDocument.elementFromPoint(x, y)
  return !hit || hit === el || el.contains(hit) || hit.contains(el)
}

/** Every element on screen with that name, last (topmost) first. */
export function candidates(target: Target, options: FindOptions = {}): HTMLElement[] {
  const root: ParentNode = options.within ? (document.querySelector(options.within) ?? document) : document
  const all = [...root.querySelectorAll<HTMLElement>(options.selector ?? TAPPABLE)]
  return all.filter((el) => shown(el) && matches(accessibleName(el), target)).reverse()
}

/** The one nothing covers, else the last in the page (sheets and new screens come last). */
function pick(target: Target, options: FindOptions): HTMLElement | null {
  const found = candidates(target, options)
  if (options.first) found.reverse()
  return found.find(onTop) ?? found[0] ?? null
}

function describe(target: Target | HTMLElement): string {
  if (typeof target === 'string') return `"${target}"`
  if (target instanceof RegExp) return String(target)
  return `"${accessibleName(target).slice(0, 40)}"`
}

/** What the autopilot did, for the recording's tap log (scripts listen on window). */
export interface AutopilotEvent {
  kind: 'tap' | 'scroll' | 'type'
  /** Centre of the element, in CSS px of the viewport. */
  x: number
  y: number
  label: string
  /** Date.now() when it happened. */
  at: number
}

export const AUTOPILOT_EVENT = 'masa7a:autopilot-event'

function emit(kind: AutopilotEvent['kind'], el: Element) {
  const r = el.getBoundingClientRect()
  const detail: AutopilotEvent = { kind, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), label: accessibleName(el).slice(0, 60), at: Date.now() }
  window.dispatchEvent(new CustomEvent(AUTOPILOT_EVENT, { detail }))
}

/**
 * A quick pulse where the finger lands (about 250 ms), so the audience sees what was tapped.
 * An Aurora dot inside a white and a Deep Ink ring reads on light screens, dark screens and photos.
 */
function showRipple(x: number, y: number) {
  const ring = document.createElement('div')
  ring.setAttribute('aria-hidden', 'true')
  ring.dataset.autopilotTap = ''
  Object.assign(ring.style, {
    position: 'fixed',
    left: `${x - 22}px`,
    top: `${y - 22}px`,
    width: '44px',
    height: '44px',
    borderRadius: '9999px',
    background: 'var(--sr-gradient-aurora)',
    pointerEvents: 'none',
    zIndex: '2147483000',
    boxShadow: '0 0 0 2px #fff, 0 0 0 4px var(--sr-ink)',
  } satisfies Partial<CSSStyleDeclaration>)
  document.body.appendChild(ring)
  const anim = ring.animate?.(
    [
      { transform: 'scale(0.5)', opacity: 0.95 },
      { transform: 'scale(1)', opacity: 0.85, offset: 0.4 },
      { transform: 'scale(1.3)', opacity: 0 },
    ],
    { duration: 260, easing: 'ease-out' },
  )
  const remove = () => ring.remove()
  if (anim) anim.onfinish = remove
  else setTimeout(remove, 260)
}

/** The page's own scroll position settles (smooth scrolling has finished). */
function settled(el: HTMLElement, signal: AbortSignal, deadline = Infinity): Promise<void> {
  return new Promise((resolve) => {
    let last = ''
    let same = 0
    let frames = 0
    const tick = () => {
      if (signal.aborted || performance.now() >= deadline) return resolve()
      const r = el.getBoundingClientRect()
      const now = `${Math.round(r.left)},${Math.round(r.top)}`
      same = now === last ? same + 1 : 0
      last = now
      frames++
      // At least 10 frames, so a smooth scroll that starts a moment late is not mistaken for done.
      if ((same >= 4 && frames >= 10) || frames > 90) return resolve()
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}

const SCROLLABLE = /^(auto|scroll|overlay)$/

interface Scroller {
  el: HTMLElement
  x: boolean
  y: boolean
}

/**
 * The element's real scroll containers, nearest first. Only `overflow: auto | scroll` boxes
 * that can actually scroll count; `overflow: hidden` wrappers (a sheet's frame, a photo strip)
 * never move. The walk stops at a fixed box (a sheet), so the page under a sheet stays put.
 * scrollIntoView did move those wrappers: the Book sheet slid up under the status bar.
 */
function scrollers(el: HTMLElement): Scroller[] {
  const found: Scroller[] = []
  const page = (document.scrollingElement ?? document.documentElement) as HTMLElement
  for (let node = el.parentElement; node && node !== page && node !== document.body; node = node.parentElement) {
    const style = getComputedStyle(node)
    const y = SCROLLABLE.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1
    const x = SCROLLABLE.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1
    if (x || y) found.push({ el: node, x, y })
    if (style.position === 'fixed') return found
  }
  if (page.scrollHeight > page.clientHeight + 1) found.push({ el: page, x: false, y: true })
  return found
}

function safeInset(name: '--safe-top' | '--safe-bottom'): number {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0
}

/** The part of a scroller where a target reads well: clear of the page's header and tab bar. */
function comfortZone(s: Scroller): { top: number; bottom: number; left: number; right: number } {
  if (s.el === document.scrollingElement || s.el === document.documentElement) {
    return { top: safeInset('--safe-top') + 64, bottom: window.innerHeight - safeInset('--safe-bottom') - 64, left: 0, right: window.innerWidth }
  }
  const r = s.el.getBoundingClientRect()
  const pad = 8
  return {
    top: Math.max(r.top, 0) + pad,
    bottom: Math.min(r.bottom, window.innerHeight) - pad,
    left: Math.max(r.left, 0) + pad,
    right: Math.min(r.right, window.innerWidth) - pad,
  }
}

/**
 * Scrolls each real scroller just enough to bring the element into its comfortable zone,
 * centring it there; a scroller where it already sits well is left alone ("nearest").
 * With `force`, the nearest scroller centres it anyway (it is covered by a bar or a footer).
 * Returns true when something scrolled.
 */
function bringIntoView(el: HTMLElement, behavior: ScrollBehavior, force: boolean): boolean {
  const r0 = el.getBoundingClientRect()
  // Where the element will be once the inner scrollers have moved (smooth scrolls finish later).
  let dx = 0
  let dy = 0
  let moved = false
  scrollers(el).forEach((s, i) => {
    const zone = comfortZone(s)
    const r = { top: r0.top - dy, bottom: r0.bottom - dy, left: r0.left - dx, right: r0.right - dx }
    let top = 0
    let left = 0
    if (s.y && ((force && i === 0) || r.top < zone.top || r.bottom > zone.bottom)) {
      const want = (r.top + r.bottom) / 2 - (zone.top + zone.bottom) / 2
      top = Math.max(-s.el.scrollTop, Math.min(want, s.el.scrollHeight - s.el.clientHeight - s.el.scrollTop))
    }
    if (s.x && (r.left < zone.left || r.right > zone.right)) {
      const want = (r.left + r.right) / 2 - (zone.left + zone.right) / 2
      left = Math.max(-s.el.scrollLeft, Math.min(want, s.el.scrollWidth - s.el.clientWidth - s.el.scrollLeft))
    }
    if (Math.abs(top) >= 1 || Math.abs(left) >= 1) {
      s.el.scrollBy({ top, left, behavior })
      dy += top
      dx += left
      moved = true
    }
  })
  return moved
}

/** Fully inside the viewport and not under a bar, a sheet or the Autopilot pill. */
function inView(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect()
  const inside = r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth
  return inside && onTop(el)
}

export function createDirector(deps: DirectorDeps): Director {
  const { signal, navigate } = deps
  const ripple = deps.ripple ?? true
  const reduce = () => document.documentElement.dataset.reduceMotion !== undefined

  const check = () => {
    if (signal.aborted) throw new Stopped()
  }

  const wait = (ms: number) =>
    new Promise<void>((resolve, reject) => {
      if (signal.aborted) return reject(new Stopped())
      const t = setTimeout(() => {
        signal.removeEventListener('abort', onAbort)
        resolve()
      }, ms)
      const onAbort = () => {
        clearTimeout(t)
        reject(new Stopped())
      }
      signal.addEventListener('abort', onAbort, { once: true })
    })

  const until = async (test: () => boolean, what: string, timeout = WAIT_MS) => {
    const end = Date.now() + timeout
    for (;;) {
      check()
      if (test()) return
      if (Date.now() > end) throw new Missed(what)
      await wait(100)
    }
  }

  const find = async (target: Target, options: FindOptions = {}) => {
    let el: HTMLElement | null = null
    await until(() => (el = pick(target, options)) !== null, describe(target), options.timeout)
    return el!
  }

  const reveal = async (target: Target | HTMLElement, options: FindOptions = {}) => {
    const el = target instanceof HTMLElement ? target : await find(target, options)
    check()
    if (!inView(el)) {
      const before = el.getBoundingClientRect()
      const behavior: ScrollBehavior = reduce() ? 'auto' : 'smooth'
      if (bringIntoView(el, behavior, false)) {
        await settled(el, signal, options.deadline)
        check()
      }
      // Still under a bar or a sheet's footer: centre it in its own scroller.
      const timeLeft = () => (options.deadline ?? Infinity) - performance.now() > 50
      if (!inView(el) && timeLeft() && bringIntoView(el, behavior, true)) {
        await settled(el, signal, options.deadline)
        check()
      }
      // A scroller that ignored the smooth request: jump instead.
      const r = el.getBoundingClientRect()
      if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) {
        bringIntoView(el, 'auto', true)
        await settled(el, signal, options.deadline)
        check()
      }
      const after = el.getBoundingClientRect()
      if (Math.abs(after.top - before.top) > 4 || Math.abs(after.left - before.left) > 4) emit('scroll', el)
    }
    return el
  }

  const tap = async (target: Target | HTMLElement, options: FindOptions = {}) => {
    const el = await reveal(target, options)
    await until(() => !(el as HTMLButtonElement).disabled, `${describe(el)} enabled`, options.timeout)
    await ring(el)
    check()
    el.click()
    return el
  }

  /** Types into the text box on screen, a few letters at a time, as React expects. */
  const type = async (text: string, { perChar = 28 } = {}) => {
    const field = (await find(/^/, { selector: 'textarea, input[type="text"], input:not([type])' })) as HTMLTextAreaElement | HTMLInputElement
    const proto = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    const setValue = Object.getOwnPropertyDescriptor(proto, 'value')?.set
    field.focus({ preventScroll: true })
    emit('type', field)
    const chars = [...text]
    const chunk = Math.max(1, Math.ceil(chars.length / 24))
    for (let i = chunk; i < chars.length + chunk; i += chunk) {
      check()
      setValue?.call(field, chars.slice(0, i).join(''))
      field.dispatchEvent(new Event('input', { bubbles: true }))
      await wait(perChar * chunk)
    }
  }

  const path = () => (window.location.hash.replace(/^#/, '').split('?')[0] || '/')

  const ring = async (el: HTMLElement, holdMs = 130) => {
    check()
    if (!ripple) return
    const r = el.getBoundingClientRect()
    emit('tap', el)
    showRipple(r.left + r.width / 2, r.top + r.height / 2)
    await wait(holdMs)
  }

  const go = async (to: string, how: 'push' | 'tab' = 'push', state?: Record<string, unknown>) => {
    check()
    navigate(to, how, state)
    await until(() => path() === to, `the screen ${to}`, WAIT_MS)
  }

  const back = async () => {
    check()
    const from = path()
    deps.back()
    await until(() => path() !== from, 'going back', WAIT_MS)
  }

  /** Plays a screen's own bus step, going to its screen first if it is not mounted. */
  const step = async (id: DemoStepId) => {
    check()
    if (!isDemoStepRegistered(id)) {
      const { route, fallback } = DEMO_STEP_ROUTES[id]
      if (route) navigate(route, 'push')
      let ready = await waitForDemoStep(id, WAIT_MS)
      check()
      if (!ready && route !== fallback) {
        navigate(fallback, 'push')
        ready = await waitForDemoStep(id, WAIT_MS)
        check()
      }
      if (!ready) throw new Missed(`the ${id} step`)
    }
    const ok = await runDemoStep(id)
    check()
    if (!ok) throw new Missed(`the ${id} step`)
  }

  return {
    signal,
    wait,
    until,
    find,
    has: (target, options = {}) => pick(target, options) !== null,
    tap,
    reveal,
    ring,
    type,
    go,
    back,
    path,
    step,
  }
}
