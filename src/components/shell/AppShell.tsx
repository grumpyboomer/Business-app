import { useMotionValue } from 'motion/react'
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ErrorInfo, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { interruptAutopilot, isAutopilotRunning, onAutopilotChange } from '../../lib/demo/bus'
import { appMode, edgeSwipeEnabled } from '../../lib/device'
import { HOST_SPACE_ID } from '../../data/ownerDemo'
import { hostRequests, requestsIn } from '../../lib/owner'
import { isTabRoot, parentPath, tabForPath, tabsFor, TABS, type TabId } from '../../lib/tabs'
import { canAct } from '../../lib/vendorOrders'
import { useJourney } from '../../state/JourneyContext'
import AutopilotPill from '../demo/AutopilotPill'
import Splash from '../Splash'
import Button from '../ui/Button'
import { BannerProvider } from './Banner'
import { ReduceMotionProvider } from './ReduceMotion'
import { ShellContext, type ShellApi } from './ShellContext'
import { takeSheetEntries } from './sheetHistory'
import StackOutlet from './StackOutlet'
import StatusBar from './StatusBar'
import { isChatTab } from './chatTabs'
import { isSelectTab, type ShellStateMessage } from './frameBridge'
import TabBar from './TabBar'

/**
 * The native-feeling iPhone shell. Fixed to the screen; only each page's own scroller moves.
 * Owns: the stack (StackOutlet), the floating tab bar with per-tab memory, tab-scoped Back,
 * banners, Reduce motion, the status bar inside the laptop frame, and the autopilot plumbing.
 */
/**
 * `chatUnread`: true while the viewer has unread person-to-person messages (Chat section, UI-C2).
 * The caller works it out (App.tsx: `unreadTotal(...) > 0` from lib/chat/rules.ts); the shell
 * shows the Chat tab's dot unless that tab is the one open.
 */
export default function AppShell({ routes, chatUnread = false }: { routes: ReactNode; chatUnread?: boolean }) {
  return (
    <ReduceMotionProvider>
      <BannerProvider>
        <ShellInner routes={routes} chatUnread={chatUnread} />
      </BannerProvider>
    </ReduceMotionProvider>
  )
}

interface Entry {
  key: string
  pathname: string
  /** Reached by tapping a tab: Back never crosses that line (iOS tab stacks). */
  viaTab: boolean
  /**
   * The tab whose stack this screen was opened in: a tab tap or a tab root starts a stack, and a
   * push stays in the stack it came from (Today → an order is still Today's stack). Only screens
   * opened inside their own tab become that tab's remembered page (UI-13).
   */
  home: TabId | null
}

/** Screens a visitor can open before choosing a demo account. */
const OPEN_PATHS = ['/welcome', '/demo', '/privacy']
const isOpenPath = (p: string) => OPEN_PATHS.includes(p) || p.startsWith('/lab')

function ShellInner({ routes, chatUnread }: { routes: ReactNode; chatUnread: boolean }) {
  const location = useLocation()
  const navType = useNavigationType()
  const navigate = useNavigate()
  const { state, dispatch } = useJourney()
  const [tabBarVisible, setTabBarVisible] = useState(true)
  const [underlayPath, setUnderlayPath] = useState<string | null>(null)
  const swipeX = useMotionValue(0)
  const scroller = useRef<HTMLDivElement | null>(null)
  const history = useRef<Entry[]>([{ key: location.key, pathname: location.pathname, viaTab: true, home: tabForPath(location.pathname) }])
  const framed = appMode() === 'framed'

  // Mirror of the in-app history, so Back stays inside the current tab.
  const lastKey = useRef(location.key)
  if (lastKey.current !== location.key) {
    lastKey.current = location.key
    const st = location.state as { tab?: boolean } | null
    const h = history.current
    const own = tabForPath(location.pathname)
    const startsStack = st?.tab === true || isTabRoot(location.pathname)
    const entry: Entry = { key: location.key, pathname: location.pathname, viaTab: st?.tab === true, home: startsStack ? own : (h[h.length - 1]?.home ?? own) }
    if (navType === 'PUSH') h.push(entry)
    else if (navType === 'REPLACE') h[h.length - 1] = entry
    else {
      const i = h.findIndex((e) => e.key === location.key)
      history.current = i >= 0 ? h.slice(0, i + 1) : [{ ...entry, home: own }]
    }
  }
  const here = history.current[history.current.length - 1]
  const ownTab = tabForPath(location.pathname)
  // The selected tab is the stack you are in (iOS), so Today stays selected on an order opened from Today.
  const activeTab = here?.pathname === location.pathname ? (here.home ?? ownTab) : ownTab

  // Per-tab memory: remember the last screen of each tab, only for screens opened inside that tab.
  useEffect(() => {
    if (ownTab && activeTab === ownTab) dispatch({ type: 'setTabPath', tab: ownTab, path: location.pathname })
  }, [activeTab, ownTab, location.pathname, dispatch])

  // Tell the laptop frame which screen is showing (keeps its address bar in step for reloads).
  useEffect(() => {
    if (framed) window.parent.postMessage({ type: 'masa7a:route', hash: window.location.hash }, window.location.origin)
  }, [framed, location.key])

  // window.scrollTo is left alone (6 Dec): screens scroll their own page with usePageScroller().
  // Libraries call window.scrollTo to put the *window* back (motion after measuring height: 'auto',
  // react-modal-sheet's scroll lock), and sending those calls to the page made every fold that
  // opened jump the page to the top.

  // Any real tap stops the autopilot; the journey mirrors whether it is running.
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (e.isTrusted && isAutopilotRunning()) interruptAutopilot()
    }
    document.addEventListener('pointerdown', onDown, true)
    const off = onAutopilotChange((running) => dispatch({ type: 'setDemo', patch: { autopilot: running } }))
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      off()
    }
  }, [dispatch])

  // Back returns to the screen you came from (also across tabs, e.g. Assistant → a space → Back
  // lands on the Assistant again), but never past a tab tap: that is a new stack.
  const canPop = useCallback((pathname: string) => {
    const h = history.current
    if (h.length < 2) return false
    const here = h[h.length - 1]
    return here.pathname === pathname && !here.viaTab
  }, [])

  const previousPath = useCallback(
    (pathname: string) => {
      const h = history.current
      return canPop(pathname) ? h[h.length - 2].pathname : parentPath(pathname)
    },
    [canPop],
  )

  const goBack = useCallback(
    (options?: { instant?: boolean }) => {
      const here = location.pathname
      // An open sheet's history entries sit on top of this screen's entry: step past them too.
      if (canPop(here)) navigate(-1 - takeSheetEntries())
      // No history to go back to (a deep link or a refresh): replace, so the browser's own Back
      // does not bounce forward again.
      else navigate(parentPath(here), { replace: true, state: options?.instant ? { tab: true } : { back: true } })
    },
    [canPop, location.pathname, navigate],
  )

  const shell: ShellApi = useMemo(
    () => ({
      goBack,
      canPop,
      setTabBarVisible,
      registerScroller: (el) => {
        scroller.current = el
      },
      swipeX,
      setSwipeUnderlay: setUnderlayPath,
      previousPath,
      edgeSwipe: edgeSwipeEnabled(),
    }),
    [goBack, canPop, swipeX, previousPath],
  )

  const role = state.account?.role ?? 'renter'
  const tabs = tabsFor(role)
  /** This menu's Chat tab, once lib/tabs.ts has one (CH-B). */
  const chatTab = tabs.find((t) => isChatTab(t.id))?.id ?? null
  // Owner: a dot on Requests while a booking request or a vendor visit waits for an answer.
  const ownerWaiting = useMemo(() => {
    if (role !== 'owner') return false
    const pending = requestsIn(hostRequests(state.host, state.bookings, state.brief?.eventType ?? null), 'pending').length
    const visits = state.vendor.orders.filter((o) => o.spaceId === HOST_SPACE_ID && canAct(o, 'approve-access', 'owner')).length
    return pending + visits > 0
  }, [role, state.host, state.bookings, state.brief, state.vendor.orders])
  const selectTab = (tab: TabId) => {
    const root = TABS.find((t) => t.id === tab)!.root
    if (tab === activeTab) {
      if (location.pathname === root) scroller.current?.scrollTo({ top: 0, behavior: 'smooth' })
      else navigate(root, { state: { back: true } })
      return
    }
    navigate(state.tabStacks[tab] ?? root, { state: { tab: true } })
  }

  const badges: Partial<Record<string, boolean>> = {
    bookings: state.bookings.some((b) => !b.example) && activeTab !== 'bookings',
    requests: ownerWaiting && activeTab !== 'requests',
    ...(chatTab ? { [chatTab]: chatUnread && activeTab !== chatTab } : {}),
  }

  // Laptop side rail (PhoneFrame.tsx): mirror the account, the open tab and the dots to the frame
  // host, and open a tab when the rail asks, through the same selectTab as the tab bar.
  const accountRole = state.account?.role ?? null
  const badgeKey = JSON.stringify(badges)
  useEffect(() => {
    if (!framed) return
    const msg: ShellStateMessage = { type: 'masa7a:shell', role: accountRole, active: activeTab, badges: JSON.parse(badgeKey) as ShellStateMessage['badges'] }
    window.parent.postMessage(msg, window.location.origin)
  }, [framed, accountRole, activeTab, badgeKey])
  const selectTabRef = useRef(selectTab)
  useEffect(() => {
    selectTabRef.current = selectTab
  })
  useEffect(() => {
    if (!framed) return
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent || !isSelectTab(e.data)) return
      if (tabs.some((t) => t.id === e.data.tab)) selectTabRef.current(e.data.tab)
    }
    window.addEventListener('message', on)
    return () => window.removeEventListener('message', on)
  }, [framed, tabs])

  // Every visit starts on the log-in page until a demo account is chosen (4 Dec).
  if (!state.account && !isOpenPath(location.pathname)) return <Navigate to="/welcome" replace state={{ tab: true }} />

  return (
    <ShellContext value={shell}>
      <div className="app-shell" data-tabbar={tabBarVisible && Boolean(state.account)}>
        {framed && <StatusBar />}
        <ShellErrorBoundary resetKey={location.pathname}>
          <StackOutlet routes={routes} underlayPath={underlayPath} />
        </ShellErrorBoundary>
        <TabBar
          tabs={tabs}
          visible={tabBarVisible && Boolean(state.account)}
          active={activeTab}
          onSelect={selectTab}
          badges={badges}
        />
        <AutopilotPill />
        <div className="rotate-hint fixed inset-0 z-[90] place-items-center bg-deep p-8 text-center text-paper">
          <p className="text-[19px] font-semibold">Turn your phone back to portrait</p>
        </div>
        <Splash />
      </div>
    </ShellContext>
  )
}

/**
 * A screen that throws shows this instead of a white app (UI-13): the tab bar stays, and Reload
 * starts the app again. Moving to another screen clears it. No emoji: it is an error.
 */
class ShellErrorBoundary extends Component<{ resetKey: string; children: ReactNode }, { failedAt: string | null }> {
  state = { failedAt: null as string | null }

  static getDerivedStateFromError(): { failedAt: string } {
    return { failedAt: '' }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Screen failed', error, info.componentStack)
    this.setState({ failedAt: this.props.resetKey })
  }

  componentDidUpdate(prev: { resetKey: string }): void {
    if (this.state.failedAt !== null && prev.resetKey !== this.props.resetKey && this.state.failedAt !== this.props.resetKey) this.setState({ failedAt: null })
  }

  render() {
    if (this.state.failedAt === null) return this.props.children
    return (
      <div role="alert" className="absolute inset-0 grid place-items-center px-6" style={{ paddingTop: 'var(--safe-top)' }}>
        <div className="card w-full max-w-sm px-6 py-8 text-center">
          <h1 className="font-display text-[20px] font-semibold text-ink">Something went wrong</h1>
          <p className="mt-2 text-[15px] leading-5 text-slate">This screen couldn’t load. Reload to start again; your demo progress is kept.</p>
          <Button variant="primary" block className="mt-5" onClick={() => window.location.reload()}>
            Reload
          </Button>
        </div>
      </div>
    )
  }
}
