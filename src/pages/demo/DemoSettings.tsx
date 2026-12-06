import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AiTag from '../../components/ai/AiTag'
import { resetChat } from '../../components/assistant/chatStore'
import { resetInbox } from '../../components/chat/inboxStore'
import { useBanner } from '../../components/shell/Banner'
import LargeTitle from '../../components/shell/LargeTitle'
import { useOsReduceMotion } from '../../components/shell/ReduceMotion'
import { useTheme } from '../../components/ThemeToggle'
import Button from '../../components/ui/Button'
import SegmentedControl from '../../components/ui/SegmentedControl'
import Switch from '../../components/ui/Switch'
import { REGA_FAL_LICENCE } from '../../config/business'
import { interruptAutopilot } from '../../lib/demo/bus'
import { estimateSeconds, JOURNEY_LABEL, requestAutopilot, stepsFor, useAutopilotProgress, type AutopilotJourney, type StepStatus } from '../../lib/demo/autopilot'
import { useJourney } from '../../state/JourneyContext'
import Sparkle from '../../components/ai/Sparkle'

/**
 * /demo: the expo booth's settings. Start the autopilot (renter, owner or full), fire the demo
 * notifications by hand, Reduce motion, theme, keep the screen on, check offline readiness,
 * and Reset demo for the next visitor. Nothing here is sent anywhere.
 */

const SPLASH_KEY = 'masa7a-splash-shown'

export default function DemoSettings() {
  const { state, dispatch } = useJourney()
  const navigate = useNavigate()
  const banner = useBanner()
  const [theme, setTheme] = useTheme()
  const osReduced = useOsReduceMotion()
  const progress = useAutopilotProgress()
  const [journey, setJourney] = useState<AutopilotJourney>('full')
  const running = state.demo.autopilot || progress.status === 'running'
  const wake = useWakeLock()
  const offline = useOfflineStatus()

  const freshJourney = () => {
    interruptAutopilot()
    dispatch({ type: 'reset' })
    resetChat()
    resetInbox()
  }
  // The runner resets the demo itself before it plays (AutopilotPill).
  const start = () => {
    interruptAutopilot()
    requestAutopilot(journey)
  }
  const resetDemo = () => {
    freshJourney()
    try {
      sessionStorage.removeItem(SPLASH_KEY)
      // The renter and owner screens keep a few choices of their own (cancelled bookings, ratings,
      // hours, notification switches) under these prefixes.
      for (const key of Object.keys(sessionStorage)) {
        if (key.startsWith('masa7a-renter-') || key.startsWith('masa7a-owner-')) sessionStorage.removeItem(key)
      }
    } catch {
      // Storage blocked: the splash just will not replay.
    }
    navigate('/', { replace: true, state: { tab: true } })
  }

  // The last run's step list for this journey, or the plan if it has not run yet.
  const lastRun = progress.steps.length > 0 && progress.journey === journey ? progress.steps : null
  const steps = lastRun ?? stepsFor(journey).map((s) => ({ id: s.id, caption: s.caption, status: 'pending' as StepStatus }))

  return (
    <section className="pb-8">
      <LargeTitle>Demo settings</LargeTitle>
      <p className="px-4 text-[15px] leading-5 text-slate">For the BUS 200 Expo booth. Nothing here is sent anywhere.</p>

      <Group title="Autopilot">
        <p className="text-[15px] leading-5 text-slate">
          Plays the demo by itself, starting from a fresh demo. Any tap stops it. Haptics need a real tap, so the autopilot shows visual feedback only.
        </p>
        <SegmentedControl
          label="Which journey"
          className="mt-3 w-full"
          value={journey}
          onChange={setJourney}
          options={[
            { value: 'renter', label: 'Renter' },
            { value: 'owner', label: 'Host, vendor' },
            { value: 'full', label: 'Full' },
          ]}
        />
        <p className="mt-2 text-[13px] leading-[18px] text-slate">
          {JOURNEY_LABEL[journey]} · {steps.length} steps · about {estimateSeconds(journey)} s. A step whose screen is not ready is skipped.
        </p>
        <Button variant="primary" block className="mt-3" disabled={running} onClick={start}>
          {running ? 'Autopilot playing' : 'Start autopilot'}
        </Button>
        <ol className="mt-4 flex flex-col gap-1" aria-label={lastRun ? 'Last run' : 'Steps'}>
          {steps.map((s, i) => (
            <li key={s.id} className="flex min-h-7 items-center gap-2.5 text-[14px] leading-5">
              <StepIcon status={s.status} />
              <span className={s.status === 'skipped' ? 'text-slate line-through' : 'text-ink'}>
                {i + 1}. {s.caption}
              </span>
              {s.status === 'skipped' && <span className="ml-auto text-[12px] text-slate">skipped</span>}
            </li>
          ))}
        </ol>
      </Group>

      <Group title="Demo notifications">
        <p className="text-[15px] leading-5 text-slate">Fire a banner by hand. Each one is labelled “Demo notification”.</p>
        <div className="mt-3 flex flex-col gap-2">
          <Button onClick={() => banner.show({ title: 'Booking confirmed', body: 'The Rakah Warehouse · Thu 10 Dec · 16:00', icon: 'check', to: '/bookings' })}>Booking confirmed</Button>
          <Button onClick={() => banner.show({ title: 'Owner accepted your request', body: 'The Rakah Warehouse · set-up access 1 hour early', icon: 'bell', to: '/bookings' })}>
            Owner accepted your request
          </Button>
        </div>
      </Group>

      <Group title="Motion and look">
        <Switch
          checked={state.demo.reduceMotion}
          onChange={(on) => dispatch({ type: 'setDemo', patch: { reduceMotion: on } })}
          description={osReduced ? 'This phone already asks for less motion, so it is on anyway.' : 'Slides and springs become short fades.'}
        >
          Reduce motion
        </Switch>
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="font-semibold">Theme</span>
          <SegmentedControl
            label="Theme"
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
        </div>
      </Group>

      <Group title="At the booth">
        <Switch
          checked={wake.on}
          onChange={wake.set}
          description={wake.supported ? (wake.on && !wake.held ? 'Asked for; the phone may refuse in Low Power Mode.' : 'Stops the phone from locking while it sits on the table.') : 'Not available in this browser.'}
        >
          Keep the screen on
        </Switch>
        <div className="mt-4 flex items-start justify-between gap-3">
          <span className="flex flex-col">
            <span className="font-semibold text-ink">Offline</span>
            <span className="text-[15px] leading-5 text-slate">{offline.text}</span>
          </span>
          <span className={`mt-1 shrink-0 rounded-full px-3 py-1 text-[13px] font-semibold ${offline.ready ? 'bg-mint-tint text-ink' : 'bg-ink/8 text-slate'}`}>
            {offline.ready ? 'Ready' : 'Not yet'}
          </span>
        </div>
      </Group>

      <Group title="Start over">
        <p className="text-[15px] leading-5 text-slate">Clears the brief, bookings, shortlist, chat and owner listing for the next visitor. Keeps Reduce motion and the theme.</p>
        <Button variant="secondary" block className="mt-3" onClick={resetDemo}>
          Reset demo
        </Button>
      </Group>

      <Group title="About this prototype">
        <p className="text-[15px] leading-5 text-slate">
          Masa7a alpha prototype · BUS 200 · Team T4. Every space, owner, price and review is made up for this prototype. <Sparkle /> features carry the <AiTag /> tag.
        </p>
        <p className="mt-2 text-[15px] leading-5 text-slate">
          Licensed by REGA (FAL), licence no. {REGA_FAL_LICENCE} ·{' '}
          <Link to="/privacy" className="focus-ring underline underline-offset-2">
            Privacy notice
          </Link>
        </p>
      </Group>
    </section>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-4 mt-6">
      <h2 className="label mb-2">{title}</h2>
      <div className="card p-4">{children}</div>
    </div>
  )
}

function StepIcon({ status }: { status: StepStatus }) {
  const base = 'grid size-5 shrink-0 place-items-center rounded-full'
  if (status === 'ran')
    return (
      <span className={`${base} text-deep`} style={{ backgroundImage: 'var(--sr-gradient-aurora)' }} aria-label="Played">
        <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    )
  if (status === 'running') return <span className={`${base} border-2 border-accent`} aria-label="Playing" />
  if (status === 'skipped') return <span className={`${base} border border-dashed border-line text-[11px] text-slate`} aria-label="Skipped">–</span>
  return <span className={`${base} border border-line`} aria-label="Not played yet" />
}

// --- Keep the screen on (Screen Wake Lock; iOS Safari 16.4+, Home Screen apps from iOS 18.4) ---

let sentinel: WakeLockSentinel | null = null
let wanted = false

async function acquire(): Promise<boolean> {
  try {
    sentinel = await navigator.wakeLock.request('screen')
    sentinel.addEventListener('release', () => {
      sentinel = null
    })
    return true
  } catch {
    return false
  }
}

if (typeof document !== 'undefined') {
  // The lock drops when the app is hidden; take it again when the visitor comes back.
  document.addEventListener('visibilitychange', () => {
    if (wanted && document.visibilityState === 'visible' && !sentinel && 'wakeLock' in navigator) void acquire()
  })
}

function useWakeLock() {
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator
  const [on, setOn] = useState(wanted)
  const [held, setHeld] = useState(sentinel !== null)
  const set = (next: boolean) => {
    wanted = next
    setOn(next)
    if (!supported) return
    if (next) void acquire().then(setHeld)
    else {
      void sentinel?.release()
      sentinel = null
      setHeld(false)
    }
  }
  return { on, held, set, supported }
}

// --- Offline readiness: is the service worker active and has it precached the app? ----------

function useOfflineStatus(): { ready: boolean; text: string } {
  const [status, setStatus] = useState<{ ready: boolean; text: string }>({ ready: false, text: 'Checking…' })
  useEffect(() => {
    let alive = true
    const check = async () => {
      if (!('serviceWorker' in navigator) || !('caches' in window)) {
        return { ready: false, text: 'This browser cannot save the app for offline use.' }
      }
      const reg = await navigator.serviceWorker.getRegistration()
      if (!reg?.active) return { ready: false, text: 'Not saved yet. Open the installed app once while online (the dev server never saves it).' }
      const names = await caches.keys()
      let files = 0
      for (const name of names.filter((n) => n.includes('precache'))) files += (await (await caches.open(name)).keys()).length
      // Ask the browser not to evict the saved files (best effort, no prompt).
      await navigator.storage?.persist?.().catch(() => false)
      return files > 0
        ? { ready: true, text: `${files} files saved on this phone. Airplane mode is fine.` }
        : { ready: false, text: 'The service worker is still saving files. Keep the app open for a minute.' }
    }
    check()
      .then((s) => alive && setStatus(s))
      .catch(() => alive && setStatus({ ready: false, text: 'Could not check the offline files.' }))
    return () => {
      alive = false
    }
  }, [])
  return status
}
