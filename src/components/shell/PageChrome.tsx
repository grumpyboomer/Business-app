import { createContext, useContext, useLayoutEffect, type MutableRefObject, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

/**
 * Per-screen chrome. Every routed screen sits in its own page frame (its own scroller, nav bar
 * and footer). A screen adjusts its frame from its own file, so no track edits shell files:
 *
 *   usePageChrome({ title: 'The Rakah Warehouse', tabBar: false })
 *   <NavBarAction><IconButton label="Share">…</IconButton></NavBarAction>   // right of the nav bar
 *   <LargeTitle>Bookings</LargeTitle>                                       // iOS large title
 *   const scroller = usePageScroller()                                      // this page's scroll element
 *   usePageChrome({ onBack: () => (step > 0 ? (setStep(step - 1), true) : false) })  // multi-step Back
 *
 * Shared contract (docs/iphone/OWNERSHIP.md).
 */
export interface PageChromeOptions {
  /** Nav bar title. Defaults to the route's title (components/shell/routeMeta.ts). */
  title?: string
  /** Hide the nav bar entirely (full-screen photo or 360° screens draw their own back button). */
  hideNavBar?: boolean
  /** Show or hide the bottom tab bar on this screen. Defaults by route (lib/tabs.ts hidesTabBar). */
  tabBar?: boolean
  /** Show the small legal footer (REGA FAL, privacy, examples) at the end of the scroll. Default true. */
  footer?: boolean
  /** 'glass' (default) or 'clear': transparent bar that turns to glass once the page scrolls. */
  navTone?: 'glass' | 'clear'
  /**
   * Called by the nav bar's Back (and the edge swipe) before the shell goes back. Return true
   * when the screen handled it itself, e.g. a multi-step flow stepping back one step; anything
   * else lets the shell go back as usual.
   */
  onBack?: () => boolean | void
}

/** The screen's Back handler (kept out of the chrome state, so a new function each render is fine). */
export type BackHandler = () => boolean | void

export interface PageContextValue {
  chrome: PageChromeOptions
  setChrome: (patch: PageChromeOptions | null) => void
  /** Element the nav bar's right-hand actions portal into. */
  actionSlot: HTMLElement | null
  scrollerRef: RefObject<HTMLDivElement | null>
  /** Large title present and still on screen: the compact nav title stays hidden. */
  setLargeTitleVisible: (visible: boolean | null) => void
  pathname: string
  /** The screen's onBack from usePageChrome, if any. */
  backRef: MutableRefObject<BackHandler | null>
}

export const PageContext = createContext<PageContextValue | null>(null)

function usePage(): PageContextValue {
  const page = useContext(PageContext)
  if (!page) throw new Error('Page chrome hooks must be used inside a routed screen of the shell')
  return page
}

/** Sets this screen's chrome while it is mounted. Pass only what differs from the defaults. */
export function usePageChrome(options: PageChromeOptions): void {
  const { setChrome, backRef } = usePage()
  const { title, hideNavBar, tabBar, footer, navTone, onBack } = options
  useLayoutEffect(() => {
    setChrome({ title, hideNavBar, tabBar, footer, navTone })
    return () => setChrome(null)
  }, [setChrome, title, hideNavBar, tabBar, footer, navTone])
  useLayoutEffect(() => {
    if (!onBack) return
    backRef.current = onBack
    return () => {
      if (backRef.current === onBack) backRef.current = null
    }
  }, [backRef, onBack])
}

/** This screen's scroll container (use it instead of window for scroll position and scrollTo). */
export function usePageScroller(): RefObject<HTMLDivElement | null> {
  return usePage().scrollerRef
}

/** Puts actions (IconButtons) at the right end of this screen's nav bar. */
export function NavBarAction({ children }: { children: ReactNode }) {
  const { actionSlot } = usePage()
  return actionSlot ? createPortal(children, actionSlot) : null
}

/** Optional: lets components outside the shell (tests, lab) render without a page frame. */
export function useOptionalPage(): PageContextValue | null {
  return useContext(PageContext)
}
