import { AnimatePresence, motion } from 'motion/react'
import { startTransition, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { interruptAutopilot, isAutopilotRunning } from '../../lib/demo/bus'
import { AUTOPILOT_SPACES, clearAutopilotStatus, HOME, recordingMode, runAutopilot, takeAutopilotRequest, useAutopilotProgress } from '../../lib/demo/autopilot'
import { preloadDemo, scheduleSpaceIds } from '../../lib/demo/preload'
import { loadSchedule, runSchedule, scheduleParam } from '../../lib/demo/schedule'
import type { Role } from '../../lib/tabs'
import { DEMO_ACCOUNTS } from '../../lib/journey'
import { resetChat } from '../assistant/chatStore'
import { resetInbox } from '../chat/inboxStore'
import { useShell } from '../shell/ShellContext'
import { spring } from '../../lib/motion'
import { useJourney } from '../../state/JourneyContext'
import { useBanner } from '../shell/Banner'
import { SparkleText } from '../ai/Sparkle'

/**
 * The visible "Autopilot" pill, and the runner behind it. It lives in the shell (always mounted),
 * so the script keeps playing while screens change. While it plays the pill shows the step,
 * "3 of 12" and a progress bar; any real tap or key press stops it ("Stopped · over to you").
 * Not an AI feature, so no AI orb or tag here.
 */
const theme = (): 'light' | 'dark' => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

export default function AutopilotPill() {
  const progress = useAutopilotProgress()
  const navigate = useNavigate()
  const banner = useBanner()
  const { state, dispatch } = useJourney()
  const accountRole = useRef(state.account?.role ?? null)
  accountRole.current = state.account?.role ?? null
  const shell = useShell()
  const shellRef = useRef(shell)
  shellRef.current = shell

  // Every run starts from the same demo: a fresh journey, chat and inbox, signed in as Sara.
  const reset = () => {
    dispatch({ type: 'reset' })
    dispatch({ type: 'setAccount', account: DEMO_ACCOUNTS.renter })
    accountRole.current = 'renter'
    resetChat()
    resetInbox()
    try {
      for (const key of Object.keys(sessionStorage)) {
        if (key.startsWith('masa7a-renter-') || key.startsWith('masa7a-owner-')) sessionStorage.removeItem(key)
      }
    } catch {
      // Storage blocked: nothing to clear.
    }
  }
  // A transition, like the router's own navigation, so the new account and its home
  // screen render together (no frame of the old screen in the new account).
  const setRole = (role: Role) => {
    if (accountRole.current !== role) startTransition(() => dispatch({ type: 'setAccount', account: DEMO_ACCOUNTS[role] }))
    accountRole.current = role
  }
  const go = (to: string, how: 'push' | 'tab', extra?: Record<string, unknown>) => navigate(to, { state: how === 'tab' ? { tab: true, ...extra } : extra })
  const deps = useRef({ reset, setRole, go })
  deps.current = { reset, setRole, go }

  // Run a journey when /demo asks for one.
  useEffect(() => {
    if (!progress.requested) return
    const journey = takeAutopilotRequest()
    if (!journey) return
    void runAutopilot({
      journey,
      navigate: (to, how, extra) => deps.current.go(to, how, extra),
      back: () => shellRef.current.goBack(),
      reset: () => deps.current.reset(),
      setRole: (role) => deps.current.setRole(role),
      // Recording mode shows no app notices (they slide in under the status bar).
      showBanner: recordingMode() ? undefined : banner.show,
      // A cold first visit loads the map, photos, 360° tour and dollhouse here, before step 1.
      preload: (onProgress, signal) => preloadDemo({ spaceIds: AUTOPILOT_SPACES, theme: theme(), onProgress, signal }),
    })
  }, [progress.requested, banner.show])

  // Schedule mode (?rec=1&schedule=…): plays timed events on the music's beats, once per load.
  useEffect(() => {
    const value = scheduleParam()
    if (!value) return
    let cancelled = false
    document.documentElement.dataset.schedule = 'loading'
    loadSchedule(value)
      .then(async (schedule) => {
        if (cancelled) return
        // Timing starts only once the files are here (the recorder waits for "ready").
        await preloadDemo({ spaceIds: scheduleSpaceIds(schedule.events), theme: theme() })
        if (cancelled) return
        void runSchedule(schedule, {
          navigate: (to, how, extra) => deps.current.go(to, how, extra),
          back: () => shellRef.current.goBack(),
          reset: () => deps.current.reset(),
          setRole: (role) => deps.current.setRole(role),
          home: HOME,
          waitForGo: new URLSearchParams(window.location.search).get('go') === 'wait',
        })
      })
      .catch((err: unknown) => {
        document.documentElement.dataset.schedule = 'error'
        console.warn('[demo] schedule not loaded', err)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Recording mode hides the app's own notices too (banners from any screen, e.g. "Calls open
  // in the full app"): the video shows the app's screens and the tap pulse only.
  useEffect(() => {
    if (!recordingMode()) return
    const style = document.createElement('style')
    style.dataset.recordingMode = ''
    style.textContent = '[data-sonner-toaster], div.pointer-events-none.absolute.inset-x-0.top-0 > div[role="status"][aria-live="polite"] { display: none !important; }'
    document.head.appendChild(style)
    return () => style.remove()
  }, [])

  // A real key press stops it too (taps are caught by AppShell).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isTrusted && isAutopilotRunning()) interruptAutopilot()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [])

  // "Finished" and "Stopped" show for a moment, then the pill leaves.
  useEffect(() => {
    if (progress.status !== 'done' && progress.status !== 'stopped') return
    const t = setTimeout(clearAutopilotStatus, 2200)
    return () => clearTimeout(t)
  }, [progress.status])

  const visible = progress.status !== 'idle'
  const total = progress.steps.length
  const step = progress.steps[progress.current]
  const preparing = progress.status === 'running' ? progress.preparing : null
  const label =
    preparing !== null
      ? `Getting the demo ready… ${Math.round(preparing * 100)}%`
      : progress.status === 'running'
      ? `${progress.current + 1} of ${total} · ${step?.caption ?? ''}`
      : progress.status === 'done'
        ? 'Autopilot finished'
        : 'Stopped · over to you'
  const done = progress.steps.filter((s) => s.status === 'ran' || s.status === 'skipped').length

  // Recording mode (?rec=1): no pill on screen, only the tap pulse. A hidden copy of the
  // status and caption stays for the recording and rehearsal scripts. The "Getting the demo
  // ready" state still shows, as it comes before step 1 and the first tap.
  if (recordingMode() && preparing === null) {
    return visible ? (
      <span hidden data-autopilot-status={progress.status}>
        {label}
      </span>
    ) : null
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 z-[65] flex justify-center px-3" style={{ top: 'calc(var(--safe-top) + 50px)' }}>
      <AnimatePresence>
        {visible && (
          <motion.button
            key="pill"
            type="button"
            data-autopilot-status={progress.status}
            onClick={interruptAutopilot}
            initial={{ y: -24, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -24, opacity: 0, scale: 0.96 }}
            transition={spring.snappy}
            aria-live="polite"
            aria-label={preparing !== null ? `Autopilot, ${label}. Tap anywhere to stop.` : progress.status === 'running' ? `Autopilot playing, ${label}. Tap anywhere to stop.` : label}
            className="glass focus-ring pointer-events-auto relative flex min-h-11 max-w-full items-center gap-2.5 overflow-hidden rounded-full py-1.5 pl-1.5 pr-4 text-left"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-deep text-paper" aria-hidden="true">
              {progress.status === 'running' ? (
                <svg width="14" height="14" viewBox="0 0 24 24">
                  <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" />
                  <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" />
                </svg>
              ) : progress.status === 'done' ? (
                <svg width="16" height="16" viewBox="0 0 24 24">
                  <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24">
                  <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
                </svg>
              )}
            </span>
            <span className="min-w-0">
              <span className="label block leading-4 text-ink">Autopilot{progress.status === 'running' ? ' · tap to stop' : ''}</span>
              <span className="block truncate text-[14px] font-semibold leading-5 text-ink"><SparkleText text={label} /></span>
            </span>
            {progress.status === 'running' && total > 0 && (
              <motion.span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[3px] origin-left"
                style={{ backgroundImage: 'var(--sr-gradient-aurora)' }}
                initial={false}
                animate={{ scaleX: preparing ?? done / total }}
                transition={spring.smooth}
              />
            )}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}
