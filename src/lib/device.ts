/**
 * Where the app is running. The same build runs three ways:
 * - 'standalone': installed on the Home Screen (full screen, our own edge-swipe back).
 * - 'framed':     inside the laptop PhoneFrame (an iframe sized like an iPhone 12).
 * - 'browser':    a normal browser tab (phone Safari, or a narrow desktop window).
 * The frame host itself (the laptop page that draws the phone) is decided in main.tsx.
 */

export type AppMode = 'standalone' | 'framed' | 'browser'

export function isFramed(): boolean {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}

export function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean }
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
}

export function appMode(): AppMode {
  if (isFramed()) return 'framed'
  if (isStandalone()) return 'standalone'
  return 'browser'
}

/** Wider than a phone: the laptop shows the app inside the phone frame. */
export const FRAME_MEDIA = '(min-width: 700px)'

/**
 * True when this top-level page should draw the phone frame instead of the app.
 * `?frame=0` before the hash turns the frame off (screenshots, debugging).
 */
export function shouldHostFrame(): boolean {
  if (isFramed() || isStandalone()) return false
  if (new URLSearchParams(window.location.search).get('frame') === '0') return false
  return window.matchMedia(FRAME_MEDIA).matches
}

/** Our edge swipe runs only where the system has none: the Home Screen app and the laptop frame. */
export function edgeSwipeEnabled(): boolean {
  const mode = appMode()
  return mode === 'standalone' || mode === 'framed'
}
