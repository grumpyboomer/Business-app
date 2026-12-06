import { useSyncExternalStore } from 'react'
import type { BannerOptions } from '../../components/shell/Banner'
import { getSpace } from '../../data/spaces'
import { waitForDemoTour } from '../../components/tour/tourDemo'
import { formatDay } from '../assistant'
import { INITIAL_JOURNEY, loadJourney, type JourneyState } from '../journey'
import type { Role } from '../tabs'
import { beginAutopilot, demoWait, endAutopilot, onAutopilotInterrupt } from './bus'
import { candidates, createDirector, Missed, Stopped, type Director } from './director'

/**
 * The demo autopilot, v2 (assistant-demo track, 5 Dec 2026). One story in about 75 s:
 *
 *   Sara (renter) finds the Beachfront Villa on the map, sees it set up (✦ preview) and in 360°,
 *   asks Yousef before booking, accepts his offer (Book fills itself in), adds a decor quote from
 *   a vendor to her plan, signs, pays, opens her pass and calls Yousef through a masked number,
 *   then writes to Majed in Arabic and taps ✦ Translate. Majed (host) checks Today and Earnings
 *   and lets ✦ Draft a reply answer Hessa. Dana Print House (vendor) sends Faisal a quote.
 *
 * Each beat drives the real screens through the director (lib/demo/director.ts): it waits for
 * what it needs on screen, never a fixed sleep, and plays the screens' own bus steps for the rich
 * animations (set-up preview, 360°, signing, paying, the pass). Holds only pace the audience.
 *
 * - It resets the demo first, so it always starts from the same state.
 * - Smart help and Translate use their canned answers while it plays, so it runs offline.
 * - A beat whose screen does not show what it needs is skipped with a console note.
 * - Any real tap or key press stops it (AppShell + AutopilotPill); the pill shows "Stopped".
 * - It never fires haptics (WebKit needs a real tap); every tap shows a ring instead.
 *
 * The runner lives in the always-mounted AutopilotPill, so it keeps going while screens change.
 * Screens start it with requestAutopilot(journey).
 */

export type AutopilotJourney = 'renter' | 'owner' | 'full'

export interface Beat {
  id: string
  /** Shown in the Autopilot pill while the beat plays. */
  caption: string
  /** Whose phone it is: the runner signs in as that demo account first. */
  role: Role
  /** Pause after the beat so the audience can take in the result (ms). */
  holdMs: number
  run: (d: Director) => Promise<void>
  /** A demo notification after the beat, if the state shows it really happened. */
  banner?: (state: JourneyState) => BannerOptions | null
}

/** "Booking confirmed": only after a real (demo) booking, never for the seeded example. */
export function bookingConfirmedBanner(state: JourneyState): BannerOptions | null {
  const b = state.confirmed
  if (!b || b.example) return null
  const space = getSpace(b.spaceId)
  const when = [b.date ? formatDay(b.date) : null, b.startTime].filter(Boolean).join(' · ')
  return { title: 'Booking confirmed', body: [space?.name ?? 'Your space', when].filter(Boolean).join(' · '), icon: 'check', to: `/bookings/${b.reference}`, duration: 3500 }
}

const TABS = 'nav[aria-label="Main"]'
const SPACE = 'beach-villa'
/** Spaces whose photos, 360° tour and dollhouse the script shows (preloaded before step 1). */
export const AUTOPILOT_SPACES: readonly string[] = [SPACE]
/** A Friday or Saturday chip in the plan's dates (not a fully booked one). */
const WEEKEND = /^(Fri|Sat) \d{1,2} [A-Z][a-z]{2}$/
/** Sara's line to Majed (it has a canned translation, lib/chat/translate.ts). */
export const ARABIC_LINE = 'هل يمكن أن يبدأ التجهيز الساعة ٣ عصرًا؟'

/** The whole script, in play order. */
export const AUTOPILOT_SCRIPT: readonly Beat[] = [
  {
    id: 'explore.map',
    caption: 'Birthdays, on the map',
    role: 'renter',
    holdMs: 200,
    run: async (d) => {
      // Explore v2: a door, a kind of event, then the live map card.
      await d.wait(500)
      await d.tap(/^\W*Personal$/u)
      await d.tap('Birthdays')
      await d.wait(600)
      await d.tap(/^Open the map\./)
      await d.wait(700)
      await d.tap(/^Beachfront Villa, Half Moon Bay, SAR/)
      await d.wait(800)
      await d.tap(/^Beachfront Villa, Half Moon Bay, \d+ of \d+\. Open space$/)
      await d.until(() => d.path() === `/space/${SPACE}`, 'the space page')
    },
  },
  {
    id: 'space.setup',
    caption: 'Seeing it set up · ✦ preview',
    role: 'renter',
    holdMs: 1800,
    run: async (d) => {
      await d.wait(500)
      await d.tap('Show set-up preview')
      await d.find('Show empty space')
    },
  },
  {
    id: 'space.tour',
    caption: 'Looking around in 360°',
    role: 'renter',
    holdMs: 300,
    // Opens the tour in demo mode (the guided tour plays), like the screen's own 'space.tour'
    // step, but comes back with the shell's current Back so it lands on the space page again.
    run: async (d) => {
      const chip = await d.reveal(/^360°/)
      await d.ring(chip)
      const tour = waitForDemoTour(d.signal, 7500)
      await d.go(`/space/${SPACE}/tour`, 'push', { demo: true })
      await tour
      await d.back()
      await d.until(() => d.path() === `/space/${SPACE}`, 'the space page')
      await d.wait(600)
    },
  },
  {
    id: 'ask.host',
    caption: 'Picking a day, asking Yousef',
    role: 'renter',
    holdMs: 400,
    run: async (d) => {
      // A date first, so Yousef's offer (and later Book) has the day, the hours and the guests.
      await d.tap('Choose date and time')
      await d.find(WEEKEND)
      const weekend = candidates(WEEKEND)
      await d.tap(weekend.length > 1 ? weekend[weekend.length - 2] : weekend[0])
      await d.tap(/^Start at 16:00/)
      await d.tap('40', { first: true })
      await d.wait(700)
      await d.tap('Close')
      await d.wait(500)
      await d.tap(/Ask Yousef a question$/)
      await d.tap(/^(Can we set up at .+|How early can we set up)\?$/)
      await d.wait(500)
      await d.tap('Send question')
      await d.until(() => d.path().startsWith('/chat/enq-'), 'the chat with Yousef')
      await d.find('Can you send an offer?')
    },
  },
  {
    id: 'chat.offer',
    caption: 'Yousef sends an offer',
    role: 'renter',
    holdMs: 300,
    run: async (d) => {
      await d.wait(600)
      await d.tap('Can you send an offer?')
      const accept = await d.find('Accept and book', { timeout: 8000 })
      await d.reveal(accept)
      await d.wait(1500)
      await d.tap(accept)
      await d.until(() => d.path() === `/book/${SPACE}`, 'Book')
      await d.wait(1600)
    },
  },
  {
    id: 'chat.quote',
    caption: 'A decor quote, added to the plan',
    role: 'renter',
    holdMs: 300,
    run: async (d) => {
      await d.tap('Change', { first: true })
      await d.tap(/^Ask .+ about Balloon arch$/)
      await d.tap(/\?$/)
      await d.wait(400)
      await d.tap('Send question')
      await d.until(() => d.path().startsWith('/chat/enq-'), 'the chat with the vendor')
      await d.tap('Can you send a quote?')
      const add = await d.find('Add to my plan', { timeout: 8000 })
      await d.reveal(add)
      await d.wait(1300)
      await d.tap(add)
      await d.wait(900)
      await d.back()
      await d.until(() => d.path() === `/book/${SPACE}`, 'Book')
      await d.wait(800)
    },
  },
  {
    id: 'book.sign',
    caption: 'Signing · Nafath and OTP',
    role: 'renter',
    holdMs: 300,
    run: (d) => d.step('book.next'),
  },
  {
    id: 'book.pay',
    caption: 'Paying · demo payment',
    role: 'renter',
    holdMs: 1000,
    run: (d) => d.step('book.pay'),
    banner: bookingConfirmedBanner,
  },
  {
    id: 'pass.show',
    caption: 'The access pass',
    role: 'renter',
    holdMs: 200,
    run: (d) => d.step('pass.show'),
  },
  {
    id: 'pass.call',
    caption: 'Calling Yousef · number hidden',
    role: 'renter',
    holdMs: 1600,
    run: async (d) => {
      await d.tap(/^Call Yousef$/)
      await d.wait(900)
      await d.tap('Call through Masa7a')
    },
  },
  {
    id: 'chat.translate',
    caption: 'Chat · ✦ Translate',
    role: 'renter',
    holdMs: 2200,
    run: async (d) => {
      await d.tap('Chat', { within: TABS })
      await d.find(/^Masa7a assistant, AI, pinned/)
      await d.wait(1200)
      await d.tap(/^Majed Al-Qahtani/)
      await d.wait(600)
      await d.type(ARABIC_LINE)
      await d.tap('Send')
      const translate = await d.find(/^(ترجمة|Translate)$/, { timeout: 8000 })
      await d.wait(900)
      await d.tap(translate)
      await d.find(/^(عرض الأصل|Show original)$/)
    },
  },
  {
    id: 'host.today',
    caption: 'Host · today and earnings',
    role: 'owner',
    holdMs: 1800,
    run: async (d) => {
      await d.find(/^Good (morning|afternoon|evening), Majed$/, { selector: 'h1, h2, p, span' })
      await d.wait(900)
      await d.reveal(/^Earnings$/, { selector: 'h2, h3, p, span' })
    },
  },
  {
    id: 'host.draft',
    caption: 'Host · ✦ Draft a reply',
    role: 'owner',
    holdMs: 2400,
    run: async (d) => {
      await d.tap('Chat', { within: TABS })
      await d.tap(/^Hessa Al-Khaldi/)
      await d.wait(700)
      await d.tap(/Draft a reply$/)
      await d.find(/^AI suggestion\./, { selector: 'p' })
    },
  },
  {
    id: 'vendor.quote',
    caption: 'Vendor · sending a quote',
    role: 'vendor',
    holdMs: 2400,
    run: async (d) => {
      await d.wait(900)
      await d.tap('Chat', { within: TABS })
      await d.tap(/^Faisal Al-Mutairi/)
      await d.wait(600)
      await d.tap('Send a quote')
      await d.wait(1400)
      await d.tap('Send quote')
      await d.find(/^Your quote · sent/, { selector: 'article' })
    },
  },
]

/** Where each account's phone starts. */
export const HOME: Record<Role, string> = { renter: '/', owner: '/host', vendor: '/vendor' }

export const JOURNEY_LABEL: Record<AutopilotJourney, string> = {
  renter: 'Renter journey',
  owner: 'Host and vendor',
  full: 'Full demo',
}

/** The beats a journey plays, in order. */
export function stepsFor(journey: AutopilotJourney): Beat[] {
  if (journey === 'full') return [...AUTOPILOT_SCRIPT]
  return AUTOPILOT_SCRIPT.filter((s) => (journey === 'renter' ? s.role === 'renter' : s.role !== 'renter'))
}

/** Rough length in seconds: the holds plus about 4.6 s for each beat's own taps and animations. */
export function estimateSeconds(journey: AutopilotJourney): number {
  return Math.round(stepsFor(journey).reduce((t, s) => t + s.holdMs + 4600, 0) / 1000)
}

// --- Progress store (read by the pill and /demo) ---------------------------------------

export type StepStatus = 'pending' | 'running' | 'ran' | 'skipped'
export type RunStatus = 'idle' | 'running' | 'done' | 'stopped'

export interface AutopilotProgress {
  status: RunStatus
  journey: AutopilotJourney
  steps: { id: string; caption: string; status: StepStatus }[]
  /** Index of the step playing now (or last played). */
  current: number
  /** A journey someone asked to play; the pill picks it up and runs it. */
  requested: AutopilotJourney | null
  /** While the demo's files load before step 1: how much is ready (0..1). Null otherwise. */
  preparing: number | null
}

let progress: AutopilotProgress = { status: 'idle', journey: 'full', steps: [], current: 0, requested: null, preparing: null }
const listeners = new Set<() => void>()

function setProgress(patch: Partial<AutopilotProgress>) {
  progress = { ...progress, ...patch }
  // A plain attribute the rehearsal scripts can wait on.
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.autopilot = progress.status
    if (progress.preparing === null) delete document.documentElement.dataset.demoPreload
    else document.documentElement.dataset.demoPreload = String(Math.round(progress.preparing * 100))
  }
  listeners.forEach((l) => l())
}

function markStep(index: number, status: StepStatus) {
  setProgress({ current: index, steps: progress.steps.map((s, i) => (i === index ? { ...s, status } : s)) })
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
const snapshot = () => progress

export function useAutopilotProgress(): AutopilotProgress {
  return useSyncExternalStore(subscribe, snapshot)
}

export function getAutopilotProgress(): AutopilotProgress {
  return progress
}

/**
 * Recording mode: `?rec=1` before the hash. The autopilot plays as usual and still draws
 * its tap pulse, but its pill and progress bar are hidden, so a video shows only the app
 * (the pitch deck's iPhone mockup). The normal on-device autopilot keeps its pill.
 */
export function recordingMode(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return new URLSearchParams(window.location.search).get('rec') === '1'
  } catch {
    return false
  }
}

/** Asks the always-mounted runner (AutopilotPill) to play a journey. */
export function requestAutopilot(journey: AutopilotJourney): void {
  setProgress({ requested: journey })
}

/** The runner calls this when it takes a request. */
export function takeAutopilotRequest(): AutopilotJourney | null {
  const r = progress.requested
  if (r) setProgress({ requested: null })
  return r
}

/** Back to idle after the pill has shown "finished" or "stopped". */
export function clearAutopilotStatus(): void {
  if (progress.status !== 'running') setProgress({ status: 'idle' })
}

// --- Runner -----------------------------------------------------------------------------

export interface AutopilotOptions {
  navigate: (to: string, how: 'push' | 'tab', state?: Record<string, unknown>) => void
  /** The shell's Back (pops the screen, and any sheet entries above it). */
  back?: () => void
  /** Signs in as the demo account a beat needs. */
  setRole?: (role: Role) => void
  /** Puts the demo back to its starting state (journey, chat, inbox). */
  reset?: () => void
  journey?: AutopilotJourney
  showBanner?: (options: BannerOptions) => void
  /** Current journey state; defaults to what JourneyProvider saved in sessionStorage. */
  getState?: () => JourneyState
  /** Multiplies every hold (tests use 0). */
  holdScale?: number
  /** Show the tap ring (tests turn it off). */
  ripple?: boolean
  /** The script to play (tests pass their own). */
  script?: readonly Beat[]
  /**
   * Loads what the script will show before step 1 (lib/demo/preload.ts), reporting 0..1. On a cold
   * first visit the steps otherwise time out while chunks, photos and the map are still downloading.
   */
  preload?: (onProgress: (share: number) => void, signal: AbortSignal) => Promise<unknown>
}

export interface AutopilotResult {
  ran: string[]
  skipped: string[]
  stopped: boolean
}

function savedState(): JourneyState {
  try {
    return loadJourney(window.sessionStorage)
  } catch {
    return INITIAL_JOURNEY
  }
}

/** Plays a journey. Resolves when it finishes or a tap stops it. Never throws. */
export async function runAutopilot(options: AutopilotOptions): Promise<AutopilotResult> {
  const { navigate, back = () => window.history.back(), setRole, reset, journey = 'full', showBanner, getState = savedState, holdScale = 1, ripple = true } = options
  const script = options.script ? [...options.script] : stepsFor(journey)
  const result: AutopilotResult = { ran: [], skipped: [], stopped: false }
  reset?.()
  const signal = beginAutopilot()
  const steps = script.map((s) => ({ id: s.id, caption: s.caption, status: 'pending' as StepStatus }))
  setProgress({ status: 'running', journey, current: 0, steps, preparing: options.preload ? 0 : null })
  const off = onAutopilotInterrupt(() => setProgress({ status: 'stopped', preparing: null }))
  if (options.preload) {
    // "Getting the demo ready…": a tap stops this too.
    await options.preload((share) => {
      if (!signal.aborted) setProgress({ preparing: share })
    }, signal)
    if (!signal.aborted) setProgress({ preparing: null })
  }
  const d = createDirector({ signal, navigate, back, ripple })
  let role: Role | null = null

  for (let i = 0; i < script.length; i++) {
    const beat = script[i]
    if (signal.aborted) break
    markStep(i, 'running')
    try {
      // Each account starts on its own home screen, as an instant tab switch.
      if (beat.role !== role) {
        // Same tick as the account switch, so the old screen never shows in the new account.
        setRole?.(beat.role)
        role = beat.role
        await d.go(HOME[beat.role], 'tab')
      }
      await beat.run(d)
      result.ran.push(beat.id)
      markStep(i, 'ran')
      const banner = beat.banner?.(getState())
      if (banner && showBanner) showBanner(banner)
      await d.wait(beat.holdMs * holdScale)
    } catch (err) {
      if (err instanceof Stopped || signal.aborted) break
      console.info(`[demo] beat "${beat.id}" skipped: ${err instanceof Missed ? err.message : String(err)}`)
      result.skipped.push(beat.id)
      markStep(i, 'skipped')
      await demoWait(300 * holdScale, signal)
    }
  }

  off()
  result.stopped = signal.aborted
  if (!signal.aborted) {
    endAutopilot()
    setProgress({ status: 'done' })
    console.info(`[demo] autopilot finished: ${result.ran.length} ran, ${result.skipped.length} skipped${result.skipped.length ? ` (${result.skipped.join(', ')})` : ''}`)
  } else {
    setProgress({ status: 'stopped' })
    console.info('[demo] autopilot stopped by a tap')
  }
  return result
}

/** Every beat id is used once (checked by the tests). */
export const SCRIPT_IDS_UNIQUE = new Set(AUTOPILOT_SCRIPT.map((s) => s.id)).size === AUTOPILOT_SCRIPT.length
