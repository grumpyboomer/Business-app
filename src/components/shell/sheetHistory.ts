/**
 * Sheets and the browser history (UI-6, 6 Dec).
 *
 * Each open sheet pushes one history entry (same URL, a marker in `history.state`), so the
 * browser's Back, iOS Safari's edge swipe and Escape close the top sheet instead of leaving the
 * screen. The router never sees a new location: the marker entry is a copy of the current one.
 *
 * - A sheet closed by its own button, drag or backdrop removes its entry again (history.back()).
 * - A sheet that closes because the screen navigated away leaves its entry buried under the new
 *   screen; Back later lands on it, and the popstate handler skips over it at once.
 * - shell.goBack() asks `takeSheetEntries()` how many marker entries sit on top, so an in-sheet
 *   "Done" that goes back leaves the screen in one step (AppShell).
 * - A sheet that cannot close (disableClose, e.g. while paying) puts its entry straight back.
 *
 * Only Sheet.tsx and AppShell.tsx use this module.
 */

const KEY = 'masa7aSheet'

interface Entry {
  id: string
  /** Asks the sheet's owner to close it (calls its onClose). */
  close: () => void
  /** True while the sheet may not be closed (disableClose). */
  locked: () => boolean
  /** Its history entry is still the one on top of the screen's entry. */
  pushed: boolean
}

const stack: Entry[] = []

function marker(): string | undefined {
  const s = window.history.state as Record<string, unknown> | null
  return typeof s?.[KEY] === 'string' ? (s[KEY] as string) : undefined
}

function pushMarker(id: string): void {
  const s = (window.history.state as Record<string, unknown> | null) ?? {}
  window.history.pushState({ ...s, [KEY]: id }, '')
}

let installed = false
function install(): void {
  if (installed || typeof window === 'undefined' || typeof document === 'undefined') return
  installed = true

  // A reload on a marker entry (its sheet is gone): step back onto the screen's own entry.
  if (marker()) window.history.back()

  window.addEventListener('popstate', () => {
    const m = marker()
    // Close every sheet above the entry we landed on (normally just the top one).
    for (let i = stack.length - 1; i >= 0; i--) {
      const e = stack[i]
      if (!e.pushed) continue
      if (e.id === m) break
      if (e.locked()) {
        pushMarker(e.id)
        return
      }
      e.pushed = false
      e.close()
    }
    // Landed on the entry of a sheet that is no longer open: skip it.
    if (m && !stack.some((e) => e.id === m && e.pushed)) window.history.back()
  })

  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || ev.defaultPrevented) return
    const top = stack[stack.length - 1]
    if (!top || top.locked()) return
    ev.preventDefault()
    top.close()
  })
}

/** A sheet opened: remember it and push its history entry. */
export function sheetOpened(id: string, close: () => void, locked: () => boolean): void {
  if (stack.some((e) => e.id === id)) return
  pushMarker(id)
  stack.push({ id, close, locked, pushed: true })
}

/** A sheet closed (or unmounted): forget it and remove its entry if it is still on top. */
export function sheetClosed(id: string): void {
  const i = stack.findIndex((e) => e.id === id)
  if (i < 0) return
  const [e] = stack.splice(i, 1)
  if (e.pushed && marker() === id) window.history.back()
}

/** True when this sheet is the top one (Escape and Back close it first). */
export function isTopSheet(id: string): boolean {
  return stack[stack.length - 1]?.id === id
}

/**
 * Number of sheet entries on top of the screen's own history entry. They are handed over to
 * the caller, who goes back past them (shell.goBack): the sheets will not remove them again.
 */
export function takeSheetEntries(): number {
  if (typeof window === 'undefined') return 0
  const pushed = stack.filter((e) => e.pushed)
  if (!pushed.length || marker() !== pushed[pushed.length - 1].id) return 0
  pushed.forEach((e) => {
    e.pushed = false
  })
  return pushed.length
}

install()
