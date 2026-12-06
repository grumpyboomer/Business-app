import { AnimatePresence, animate, motion, useMotionValue, useTransform, type MotionValue, type Variants } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Routes, useLocation, useNavigationType, type Location } from 'react-router-dom'
import { fade, flingVelocity, spring, stackTransition } from '../../lib/motion'
import { hidesTabBar, isTabRoot } from '../../lib/tabs'
import NavBar from './NavBar'
import { PageContext, type BackHandler, type PageChromeOptions, type PageContextValue } from './PageChrome'
import { useReduceMotion } from './ReduceMotion'
import { hidesFooter, routeTitle } from './routeMeta'
import { useShell } from './ShellContext'
import ShellFooter from './ShellFooter'

/**
 * The navigation stack. Each location renders in its own page frame (scroller + nav bar),
 * frozen to its own location so the outgoing screen keeps its content while it slides away.
 *
 * Direction: PUSH slides in from the right, POP (and Back) slides out to the right, tab
 * switches and replaces are instant. Reduce motion: short cross-fades.
 * Navigation state flags: { tab: true } = instant tab switch, { back: true } = animate as Back,
 * { morph: true } = quick cross-fade so a shared `layoutId` photo (space-photo-<id>) carries the
 * transition. For Back with a morph, call setNextStackTransition('morph') before navigate(-1).
 */

/** 1 push, -1 pop, 0 instant, 2 morph (cross-fade under a shared-element animation). */
type Dir = 1 | -1 | 0 | 2

let nextTransition: 'morph' | 'instant' | null = null
const dirCache = new Map<string, Dir>()

/** Overrides the next navigation's stack animation once (e.g. a morphing Back). */
export function setNextStackTransition(kind: 'morph' | 'instant'): void {
  nextTransition = kind
}

const slide: Variants = {
  enter: (d: Dir) =>
    d === 1
      ? { x: '100%', zIndex: 2, opacity: 1 }
      : d === -1
        ? { x: '-28%', zIndex: 1, opacity: 1 }
        : d === 2
          ? { x: 0, zIndex: 2, opacity: 0 }
          : { x: 0, zIndex: 2, opacity: 1 },
  center: (d: Dir) => ({ x: 0, opacity: 1, transition: d === 2 ? { duration: 0.3, ease: 'easeOut' } : stackTransition, transitionEnd: { zIndex: 2 } }),
  exit: (d: Dir) =>
    d === 1
      ? { x: '-28%', zIndex: 1, transition: stackTransition }
      : d === -1
        ? { x: '100%', zIndex: 3, transition: stackTransition }
        : d === 2
          ? { opacity: 0, zIndex: 1, transition: { duration: 0.3, ease: 'easeIn' } }
          : { opacity: 0, zIndex: 0, transition: { duration: 0 } },
}

const crossFade: Variants = {
  enter: (d: Dir) => ({ opacity: d === 0 ? 1 : 0, x: 0, zIndex: 2 }),
  center: { opacity: 1, x: 0, transition: fade },
  exit: (d: Dir) => ({ opacity: 0, zIndex: 1, transition: d === 0 ? { duration: 0 } : fade }),
}

let swipeCommitted = false

export default function StackOutlet({ routes, underlayPath }: { routes: ReactNode; underlayPath: string | null }) {
  const location = useLocation()
  const navType = useNavigationType()
  const reduced = useReduceMotion()
  const shell = useShell()

  // Cached per location key: the one-shot flags below must be read exactly once, even when
  // StrictMode renders twice.
  const dir: Dir = useMemo(() => {
    const cached = dirCache.get(location.key)
    if (cached !== undefined) return cached
    const d = computeDir()
    dirCache.set(location.key, d)
    if (dirCache.size > 50) dirCache.delete(dirCache.keys().next().value!)
    return d
  }, [location.key])

  function computeDir(): Dir {
    const state = location.state as { tab?: boolean; back?: boolean; morph?: boolean } | null
    const once = nextTransition
    nextTransition = null
    if (swipeCommitted) {
      swipeCommitted = false
      return 0
    }
    if (once === 'instant' || state?.tab) return 0
    if (once === 'morph' || state?.morph) return 2
    if (state?.back || navType === 'POP') return -1
    if (navType === 'PUSH') return 1
    return 0
  }

  return (
    <div id="app-stack" className="app-stack">
      {underlayPath && <SwipeUnderlay path={underlayPath} />}
      <AnimatePresence initial={false} custom={dir}>
        <PageFrame key={location.pathname} location={location} routes={routes} dir={dir} variants={reduced ? crossFade : slide} shellEdge={shell.edgeSwipe} />
      </AnimatePresence>
    </div>
  )
}

/**
 * What shows under the screen while it is swiped back: the previous screen's bar and
 * background (not a live render, so its effects never run twice).
 */
function SwipeUnderlay({ path }: { path: string }) {
  const shell = useShell()
  const x = useTransform(shell.swipeX, (v) => `${-28 + Math.min(1, v / Math.max(1, window.innerWidth)) * 28}%`)
  return (
    <motion.div aria-hidden="true" className="app-page" style={{ x, zIndex: 0 }}>
      <div style={{ paddingTop: 'var(--safe-top)' }} className="glass-flat border-b border-line/60">
        <div className="flex h-[var(--nav-h)] items-center justify-center text-[17px] font-semibold text-ink">{routeTitle(path)}</div>
      </div>
    </motion.div>
  )
}

function PageFrame({
  location,
  routes,
  dir,
  variants,
  shellEdge,
}: {
  location: Location
  routes: ReactNode
  dir: Dir
  variants: Variants
  shellEdge: boolean
}) {
  const shell = useShell()
  const current = useLocation()
  // Frozen: this frame always renders the location it was created for.
  const [frozen] = useState(location)
  const pathname = frozen.pathname
  const isActive = current.pathname === pathname
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const [chrome, setChromeState] = useState<PageChromeOptions>({})
  const [largeTitle, setLargeTitle] = useState<boolean | null>(null)
  const [actionSlot, setActionSlot] = useState<HTMLElement | null>(null)
  const backRef = useRef<BackHandler | null>(null)
  const x = useMotionValue(0)

  const setChrome = useCallback((patch: PageChromeOptions | null) => setChromeState(patch ?? {}), [])
  const page: PageContextValue = useMemo(
    () => ({ chrome, setChrome, actionSlot, scrollerRef, setLargeTitleVisible: setLargeTitle, pathname, backRef }),
    [chrome, setChrome, actionSlot, pathname],
  )
  /** The screen's own Back handler first (a multi-step flow steps back), then the shell. */
  const handledByScreen = () => backRef.current?.() === true

  const tabBar = chrome.tabBar ?? !hidesTabBar(pathname)
  const showNav = !chrome.hideNavBar
  const footer = chrome.footer ?? !hidesFooter(pathname)
  const root = isTabRoot(pathname)
  const canBack = !root

  useLayoutEffect(() => {
    if (!isActive) return
    shell.setTabBarVisible(tabBar)
  }, [isActive, tabBar, shell])

  useEffect(() => {
    if (!isActive) return
    shell.registerScroller(scrollerRef.current)
    return () => shell.registerScroller(null)
  }, [isActive, shell])

  // Scroll memory: Back and tab switches return to where you were; a new screen starts at the top.
  useLayoutEffect(() => {
    const el = scrollerRef.current
    if (!el) return
    if (dir !== 1) el.scrollTop = scrollMemory.get(pathname) ?? 0
    const save = () => scrollMemory.set(pathname, el.scrollTop)
    el.addEventListener('scroll', save, { passive: true })
    return () => el.removeEventListener('scroll', save)
    // Only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <motion.div
      className="absolute inset-0 app-page-edge"
      custom={dir}
      variants={variants}
      initial="enter"
      animate="center"
      exit="exit"
      style={{ x }}
      aria-hidden={isActive ? undefined : true}
      inert={!isActive}
    >
      <div ref={scrollerRef} className="app-page" data-tabbar={tabBar} data-navbar={showNav}>
        <PageContext value={page}>
          {showNav && (
            <NavBar
              title={chrome.title ?? routeTitle(pathname)}
              titleVisible={largeTitle !== true}
              onBack={
                canBack
                  ? () => {
                      if (!handledByScreen()) shell.goBack()
                    }
                  : null
              }
              explore={pathname === '/'}
              hasLargeTitle={largeTitle !== null}
              tone={chrome.navTone ?? 'glass'}
              scrollerRef={scrollerRef}
              actionSlotRef={setActionSlot}
            />
          )}
          <div className="app-page-body">
            <Routes location={frozen}>{routes}</Routes>
            {footer && <ShellFooter />}
          </div>
        </PageContext>
      </div>
      {shellEdge && canBack && isActive && <EdgeSwipeBack x={x} pathname={pathname} handledByScreen={handledByScreen} />}
    </motion.div>
  )
}

const scrollMemory = new Map<string, number>()

/**
 * Our own edge swipe back (a Home Screen web app has none, and the laptop frame has none).
 * A 20 px strip on the left edge; the screen follows the finger, and letting go past 35 %
 * of the width (or with a flick) goes back. The Back chevron is the button alternative.
 */
function EdgeSwipeBack({ x, pathname, handledByScreen }: { x: MotionValue<number>; pathname: string; handledByScreen: () => boolean }) {
  const shell = useShell()
  const start = useRef<{ x: number; t: number; id: number } | null>(null)
  const last = useRef<{ x: number; t: number }>({ x: 0, t: 0 })

  const end = (clientX: number) => {
    const s = start.current
    start.current = null
    if (!s) return
    const done = () => shell.setSwipeUnderlay(null)
    const width = window.innerWidth
    const dx = Math.max(0, clientX - s.x)
    const dt = Math.max(1, performance.now() - last.current.t)
    const velocity = ((clientX - last.current.x) / dt) * 1000
    const commit = dx > width * 0.35 || (velocity > flingVelocity && dx > 24)
    if (commit && handledByScreen()) {
      // The screen stepped back inside itself (a multi-step flow): settle back in place.
      animate(x, 0, spring.drag)
      animate(shell.swipeX, 0, spring.drag).then(done)
    } else if (commit) {
      animate(x, width, { ...stackTransition, duration: 0.22 }).then(() => {
        swipeCommitted = true
        shell.swipeX.set(0)
        done()
        shell.goBack({ instant: true })
      })
    } else {
      animate(x, 0, spring.drag)
      animate(shell.swipeX, 0, spring.drag).then(done)
    }
  }

  return (
    <div
      aria-hidden="true"
      className="absolute inset-y-0 left-0 z-50 w-5"
      style={{ touchAction: 'none' }}
      onPointerDown={(e) => {
        start.current = { x: e.clientX, t: performance.now(), id: e.pointerId }
        last.current = { x: e.clientX, t: performance.now() }
        e.currentTarget.setPointerCapture(e.pointerId)
        shell.setSwipeUnderlay(shell.previousPath(pathname))
      }}
      onPointerMove={(e) => {
        const s = start.current
        if (!s || s.id !== e.pointerId) return
        const dx = Math.max(0, e.clientX - s.x)
        x.set(dx)
        shell.swipeX.set(dx)
        last.current = { x: e.clientX, t: performance.now() }
      }}
      onPointerUp={(e) => end(e.clientX)}
      onPointerCancel={() => {
        start.current = null
        animate(x, 0, spring.drag)
        animate(shell.swipeX, 0, spring.drag).then(() => shell.setSwipeUnderlay(null))
      }}
    />
  )
}
