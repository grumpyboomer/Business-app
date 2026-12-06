import { getSpace, SPACES } from '../../data/spaces'
import type { Role } from '../tabs'
import { beginAutopilot, endAutopilot, isDemoStepRegistered, onAutopilotInterrupt, runDemoStep, waitForDemoStep, DEMO_STEP_IDS, type DemoStepId } from './bus'
import { candidates, createDirector, Missed, Stopped, type Director, type FindOptions, type Target } from './director'

/**
 * Schedule mode (6 Dec 2026): the Autopilot plays a list of timed events, so the slide-6 phone
 * video lands its taps on the music's beats.
 *
 *   ?rec=1&schedule=./storyboard.json#/          a URL (fetched), or
 *   ?rec=1&schedule=[{"t":1.2,...}]#/            the JSON inline (URL-encoded)
 *   ...&go=wait                                  wait for `masa7a:schedule-go` before t = 0
 *
 * Each event: `{ t, action, target?, label?, text?, route?, dur? }`, t in seconds from the start.
 * - tap: the tap ring appears at exactly t and the click follows 130 ms later. Before that, from
 *   t − lead (default 0.9 s) or as soon as the previous event is done, the director finds the
 *   target, scrolls it into view (real scrollers only) and waits until it stops moving.
 * - scroll: the scroll starts at t. type: typing starts at t (`text`, optional `dur` in s).
 * - go: opens `route` at t. back: the shell's Back at t. role: signs in as `target` at t.
 * - step: plays a screen's own animation (`target` = a bus step id) from t.
 * - mark: nothing on screen, logged only.
 *
 * Every event is logged with its real time (`masa7a:schedule-log` on window and
 * `window.__masa7aScheduleLog`), so drift can be measured. Targets are named ids (TARGETS
 * below), `name:<exact accessible name>` or `re:<regex>`.
 */

export type ScheduleAction = 'tap' | 'scroll' | 'type' | 'go' | 'back' | 'role' | 'step' | 'mark'
const ACTIONS: readonly ScheduleAction[] = ['tap', 'scroll', 'type', 'go', 'back', 'role', 'step', 'mark']

export interface ScheduleEvent {
  /** Seconds from the start (video time). */
  t: number
  action: ScheduleAction
  target?: string
  label?: string
  text?: string
  route?: string
  /** Seconds, for type. */
  dur?: number
}

export interface Schedule {
  events: ScheduleEvent[]
  /** Seconds before t when a tap may start scrolling its target into view. */
  lead: number
}

export interface ScheduleLogEntry {
  i: number
  t: number
  action: ScheduleAction
  target: string
  label: string
  /** Seconds from the start when it really happened (the ring for a tap). */
  actual: number
  /** actual − t, in ms (positive = late). */
  driftMs: number
  ok: boolean
  error?: string
  /** Centre of the target, CSS px of the viewport. */
  x?: number
  y?: number
  /** Date.now() when it happened. */
  at: number
  /** Seconds from the start when the action had finished (a step's animation, a tap's click). */
  end: number
}

/** Reads and checks a schedule: a bare array, or `{ events, lead? }`. Sorted by t. */
export function parseSchedule(json: unknown): Schedule {
  const raw = Array.isArray(json) ? { events: json } : (json as { events?: unknown; lead?: unknown } | null)
  if (!raw || !Array.isArray(raw.events)) throw new Error('schedule: expected an array of events or { events: [...] }')
  const events = raw.events.map((e: unknown, i): ScheduleEvent => {
    const ev = e as Partial<ScheduleEvent> | null
    if (!ev || typeof ev.t !== 'number' || !Number.isFinite(ev.t) || ev.t < 0) throw new Error(`schedule: event ${i} needs t >= 0`)
    const action = (ev.action ?? 'tap') as ScheduleAction
    if (!ACTIONS.includes(action)) throw new Error(`schedule: event ${i} has an unknown action "${String(ev.action)}"`)
    if ((action === 'tap' || action === 'role' || action === 'step') && !ev.target) throw new Error(`schedule: event ${i} (${action}) needs a target`)
    if (action === 'go' && !ev.route) throw new Error(`schedule: event ${i} (go) needs a route`)
    if (action === 'type' && typeof ev.text !== 'string') throw new Error(`schedule: event ${i} (type) needs text`)
    if (action === 'step' && !(DEMO_STEP_IDS as readonly string[]).includes(ev.target!)) throw new Error(`schedule: event ${i} has an unknown step "${ev.target}"`)
    return { t: ev.t, action, target: ev.target, label: ev.label, text: ev.text, route: ev.route, dur: ev.dur }
  })
  events.sort((a, b) => a.t - b.t)
  const lead = typeof raw.lead === 'number' && raw.lead >= 0 ? raw.lead : 0.9
  return { events, lead }
}

// --- Named targets -----------------------------------------------------------------------

export interface ResolvedTarget {
  target: Target
  options?: FindOptions
}

const TABS = 'nav[aria-label="Main"]'
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** "friends-nights" matches "Friends’ nights": words in order, any punctuation between. */
const words = (slug: string) => slug.split(/[-_ ]+/).filter(Boolean).map(escape).join('[^\\p{L}\\p{N}]*')
const spaceName = (id: string) => {
  // A short id works too: "daylight" for daylight-styling-studio.
  const s = getSpace(id) ?? SPACES.find((x) => x.id.startsWith(`${id}-`))
  if (!s) throw new Missed(`a space "${id}"`)
  return escape(s.name)
}

/** Fixed names. Parameterised ones (`map.pin.<space id>` …) are in `resolveTarget`. */
export const TARGETS: Record<string, ResolvedTarget> = {
  // Explore v2
  'explore.describe': { target: 'Describe your event' },
  'explore.map': { target: /^Open the map\./ },
  'map.open': { target: /^Open the map\./ },
  'map.list': { target: 'Back to the list' },
  'map.showList': { target: 'Show list' },
  // Space page
  'space.preview': { target: 'Show set-up preview' },
  'space.preview.off': { target: 'Show empty space' },
  'space.tour360': { target: '360°' },
  'space.choose': { target: 'Choose date and time' },
  'space.ask': { target: /Ask .+ a question$/ },
  // 360° tour page (mode bar)
  'tour.look': { target: 'Look', options: { within: 'nav[aria-label="View mode"]' } },
  'tour.plan': { target: 'Plan', options: { within: 'nav[aria-label="View mode"]' } },
  'tour.tour': { target: 'Tour', options: { within: 'nav[aria-label="View mode"]' } },
  'tour.3d': { target: '3D', options: { within: 'nav[aria-label="View mode"]' } },
  'space.view3d': { target: '3D', options: { within: 'nav[aria-label="View mode"]' } },
  'tour.back': { target: 'Back' },
  // Plan sheet (date, start, guests)
  'plan.start.1600': { target: /^Start at 16:00/ },
  'sheet.close': { target: 'Close' },
  // Ask sheet
  'ask.quick': { target: /^(Can we set up at .+|How early can we set up)\?$/ },
  'ask.send': { target: 'Send question' },
  // Chat with the host: the offer
  'chat.offer.request': { target: 'Can you send an offer?' },
  'chat.offer.accept': { target: 'Accept and book' },
  // Book
  'book.change': { target: 'Change', options: { first: true } },
  'chat.quote.request': { target: 'Can you send a quote?' },
  'chat.quote.add': { target: 'Add to my plan' },
  // Pass and call
  'pass.call': { target: /^Call \S+$/ },
  'call.masked': { target: 'Call through Masa7a' },
  // Chat
  'chat.send': { target: 'Send' },
  'chat.translate': { target: /^(ترجمة|Translate)$/ },
  'chat.draftReply': { target: /Draft a reply$/ },
  'vendor.quote.open': { target: 'Send a quote' },
  'vendor.quote.send': { target: 'Send quote' },
  // Tab bar
  'tab.explore': { target: 'Explore', options: { within: TABS } },
  'tab.bookings': { target: 'Bookings', options: { within: TABS } },
  'tab.chat': { target: 'Chat', options: { within: TABS } },
  'tab.account': { target: 'Account', options: { within: TABS } },
}

/** Patterns with a parameter, for the contract and the error message. */
export const TARGET_PATTERNS: Record<string, string> = {
  'explore.door.<events|personal|production>': 'an Explore door',
  'explore.kind.<slug>': 'a kind chip under a door, e.g. explore.kind.birthdays, explore.kind.photo-shoots',
  'explore.card.<space id>': 'a space card in the Explore list ("Open <name>")',
  'map.pin.<space id>': 'a price pin on the map',
  'map.card.<space id>': 'the selected space card over the map ("<name>, 1 of 3. Open space")',
  'map.row.<space id>': 'a row in the map list sheet',
  'plan.day.<mon..sun>': 'the first free chip for that weekday in the plan sheet',
  'plan.day.<mon..sun>.<n>': 'the nth (1-based) chip for that weekday',
  'plan.start.<hhmm>': 'a start-time chip, e.g. plan.start.1600',
  'plan.guests.<n>': 'a guest-count chip, e.g. plan.guests.40',
  'chat.thread.<first name>': 'a chat thread by its first name, e.g. chat.thread.hessa',
  'name:<text>': 'any tappable element with exactly that accessible name',
  're:<regex>': 'any tappable element whose accessible name matches',
}

const DAYS: Record<string, string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' }

export function resolveTarget(id: string): ResolvedTarget & { nth?: number } {
  if (TARGETS[id]) return TARGETS[id]
  if (id.startsWith('name:')) return { target: id.slice(5) }
  if (id.startsWith('re:')) return { target: new RegExp(id.slice(3), 'u') }
  const [group, kind, ...rest] = id.split('.')
  const arg = rest.join('.')
  const key = `${group}.${kind}`
  switch (key) {
    case 'explore.door':
      return { target: new RegExp(`^\\W*${words(arg)}$`, 'iu') }
    case 'explore.kind':
      return { target: new RegExp(`^${words(arg)}$`, 'iu') }
    case 'explore.card':
      return { target: new RegExp(`^Open ${spaceName(arg)}$`) }
    case 'map.pin':
      return { target: new RegExp(`^${spaceName(arg)}, SAR`) }
    case 'map.card':
      return { target: new RegExp(`^${spaceName(arg)}, \\d+ of \\d+\\. Open space$`) }
    case 'map.row':
      return { target: new RegExp(`^${spaceName(arg)}`), options: { within: '[aria-label="Spaces list"]' } }
    case 'plan.day': {
      const [day, n] = arg.split('.')
      if (!DAYS[day]) break
      return { target: new RegExp(`^${DAYS[day]} \\d{1,2} [A-Z][a-z]{2}$`), nth: n ? Number(n) : 1 }
    }
    case 'plan.start':
      if (!/^\d{4}$/.test(arg)) break
      return { target: new RegExp(`^Start at ${arg.slice(0, 2)}:${arg.slice(2)}`) }
    case 'plan.guests':
      return { target: arg, options: { first: true } }
    case 'chat.thread':
      return { target: new RegExp(`^${words(arg)}\\b`, 'iu') }
  }
  throw new Missed(`a target named "${id}" (see TARGETS)`)
}

// --- Loading -------------------------------------------------------------------------------

/** The `schedule` query value, in recording mode only. */
export function scheduleParam(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const q = new URLSearchParams(window.location.search)
    return q.get('rec') === '1' ? q.get('schedule') : null
  } catch {
    return null
  }
}

/** Inline JSON, or a URL to fetch (relative to the page). */
export async function loadSchedule(value: string): Promise<Schedule> {
  const text = value.trim()
  if (text.startsWith('[') || text.startsWith('{')) return parseSchedule(JSON.parse(text))
  const res = await fetch(new URL(text, window.location.href).toString(), { cache: 'no-store' })
  if (!res.ok) throw new Error(`schedule: ${res.status} for ${text}`)
  return parseSchedule(await res.json())
}

// --- Runner -------------------------------------------------------------------------------

export const SCHEDULE_LOG_EVENT = 'masa7a:schedule-log'
export const SCHEDULE_GO_EVENT = 'masa7a:schedule-go'
export const SCHEDULE_START_EVENT = 'masa7a:schedule-start'

declare global {
  interface Window {
    __masa7aScheduleLog?: ScheduleLogEntry[]
  }
}

export interface ScheduleDeps {
  navigate: (to: string, how: 'push' | 'tab', state?: Record<string, unknown>) => void
  back: () => void
  setRole: (role: Role) => void
  reset: () => void
  /** Each account's home screen. */
  home: Record<Role, string>
  /** Wait for SCHEDULE_GO_EVENT before t = 0 (the recorder sends it once it records). */
  waitForGo?: boolean
}

const PRESS_MS = 130
/** How long after t a tap or scroll still waits for its target before it counts as missed. */
const GRACE_MS = 2000
const ROLES: readonly Role[] = ['renter', 'owner', 'vendor']

function setStatus(status: 'loading' | 'ready' | 'running' | 'done' | 'stopped' | 'error') {
  document.documentElement.dataset.schedule = status
}

/** Resolves at the first animation frame at or after `when` (performance.now() ms). */
function frameAt(when: number, signal: AbortSignal): Promise<number> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new Stopped())
    const onAbort = () => reject(new Stopped())
    signal.addEventListener('abort', onAbort, { once: true })
    const done = (now: number) => {
      signal.removeEventListener('abort', onAbort)
      resolve(now)
    }
    // Half a 60 Hz frame early: the frame that paints closest to `when` draws the ring.
    const tick = () => {
      if (signal.aborted) return
      const now = performance.now()
      if (now >= when - 8) done(now)
      else requestAnimationFrame(tick)
    }
    const early = when - performance.now() - 40
    if (early > 0) setTimeout(() => requestAnimationFrame(tick), early)
    else requestAnimationFrame(tick)
  })
}

/** Resolves once the element has not moved for 3 frames, or at `deadline` (performance.now() ms). */
function still(el: HTMLElement, deadline: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    let last = ''
    let same = 0
    const tick = () => {
      if (signal.aborted || performance.now() >= deadline) return resolve()
      const r = el.getBoundingClientRect()
      const now = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)}`
      same = now === last ? same + 1 : 0
      last = now
      if (same >= 3) return resolve()
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}

/** Plays a schedule. Resolves with the log when it finishes or a real tap stops it. */
export async function runSchedule(schedule: Schedule, deps: ScheduleDeps): Promise<ScheduleLogEntry[]> {
  const log: ScheduleLogEntry[] = []
  window.__masa7aScheduleLog = log
  deps.reset()
  const signal = beginAutopilot()
  let stopped = false
  const off = onAutopilotInterrupt(() => {
    stopped = true
    setStatus('stopped')
  })
  const d: Director = createDirector({ signal, navigate: deps.navigate, back: deps.back })
  let role: Role = 'renter'
  deps.setRole(role)

  try {
    await d.go(deps.home.renter, 'tab')
    await d.wait(600)
    setStatus('ready')
    if (deps.waitForGo) {
      await new Promise<void>((resolve) => {
        const go = () => resolve()
        window.addEventListener(SCHEDULE_GO_EVENT, go, { once: true })
        signal.addEventListener('abort', go, { once: true })
      })
      if (signal.aborted) throw new Stopped()
    }
    await new Promise((r) => requestAnimationFrame(r))
    const t0 = performance.now()
    const epoch0 = Date.now()
    setStatus('running')
    window.dispatchEvent(new CustomEvent(SCHEDULE_START_EVENT, { detail: { at: epoch0 } }))
    const atT = (t: number) => t0 + t * 1000

    for (const [i, ev] of schedule.events.entries()) {
      if (signal.aborted) break
      const entry: ScheduleLogEntry = { i, t: ev.t, action: ev.action, target: ev.target ?? ev.route ?? '', label: ev.label ?? '', actual: 0, driftMs: 0, ok: true, at: 0, end: 0 }
      const record = (now: number, el?: Element) => {
        entry.actual = Math.round(now - t0) / 1000
        entry.driftMs = Math.round(now - atT(ev.t))
        entry.at = epoch0 + Math.round(now - t0)
        if (el) {
          const r = el.getBoundingClientRect()
          entry.x = Math.round(r.left + r.width / 2)
          entry.y = Math.round(r.top + r.height / 2)
        }
      }
      try {
        switch (ev.action) {
          case 'tap': {
            // Prepare from t − lead (or now, if later): find it, scroll it in, wait until it is still.
            const prepFrom = atT(ev.t - schedule.lead)
            if (performance.now() < prepFrom) await d.wait(prepFrom - performance.now())
            const { target, options, nth } = resolveTarget(ev.target!)
            const timeout = Math.max(1500, atT(ev.t) - performance.now() + GRACE_MS)
            let el = await d.find(target, { ...options, timeout })
            // The nth in page order (candidates lists the topmost first).
            if (nth && nth > 1) el = candidates(target, options).reverse()[nth - 1] ?? el
            el = await d.reveal(el, { deadline: atT(ev.t) - 20 })
            await d.until(() => !(el as HTMLButtonElement).disabled, `${ev.target} enabled`, Math.max(1500, atT(ev.t) - performance.now() + GRACE_MS))
            // An entrance animation or a reflow may still move it: wait until it is still (never past t).
            await still(el, atT(ev.t) - 20, signal)
            const now = await frameAt(atT(ev.t), signal)
            record(now, el)
            await d.ring(el, PRESS_MS)
            el.click()
            break
          }
          case 'scroll': {
            const { target, options } = resolveTarget(ev.target!)
            const el = await d.find(target, { ...options, timeout: Math.max(1500, atT(ev.t) - performance.now() + GRACE_MS) })
            record(await frameAt(atT(ev.t), signal), el)
            await d.reveal(el)
            break
          }
          case 'type': {
            const now = await frameAt(atT(ev.t), signal)
            record(now)
            const chars = [...(ev.text ?? '')].length || 1
            await d.type(ev.text ?? '', ev.dur ? { perChar: Math.max(5, (ev.dur * 1000) / chars) } : undefined)
            break
          }
          case 'go':
            record(await frameAt(atT(ev.t), signal))
            await d.go(ev.route!, 'push')
            break
          case 'back':
            record(await frameAt(atT(ev.t), signal))
            await d.back()
            break
          case 'role': {
            const next = ev.target as Role
            if (!ROLES.includes(next)) throw new Missed(`a role "${ev.target}"`)
            record(await frameAt(atT(ev.t), signal))
            if (next !== role) deps.setRole(next)
            role = next
            await d.go(deps.home[next], 'tab')
            break
          }
          case 'step': {
            const id = ev.target as DemoStepId
            const ready = isDemoStepRegistered(id) || (await waitForDemoStep(id, Math.max(500, atT(ev.t) - performance.now() + 2000)))
            if (!ready) throw new Missed(`the ${id} step`)
            record(await frameAt(atT(ev.t), signal))
            if (!(await runDemoStep(id))) throw new Missed(`the ${id} step`)
            break
          }
          case 'mark':
            record(await frameAt(atT(ev.t), signal))
            break
        }
      } catch (err) {
        if (err instanceof Stopped || signal.aborted) break
        entry.ok = false
        entry.error = err instanceof Error ? err.message : String(err)
        if (!entry.at) record(performance.now())
        console.info(`[demo] schedule event ${i} (${ev.action} ${entry.target}) missed: ${entry.error}`)
      }
      entry.end = Math.round(performance.now() - t0) / 1000
      log.push(entry)
      window.dispatchEvent(new CustomEvent(SCHEDULE_LOG_EVENT, { detail: entry }))
    }
  } catch (err) {
    if (!(err instanceof Stopped)) console.warn('[demo] schedule failed', err)
  }

  off()
  if (!signal.aborted) {
    endAutopilot()
    setStatus('done')
    const taps = log.filter((e) => e.ok && e.action === 'tap').map((e) => Math.abs(e.driftMs))
    console.info(`[demo] schedule finished: ${log.filter((e) => e.ok).length} of ${log.length} events, max tap drift ${taps.length ? Math.max(...taps) : 0} ms`)
  } else if (!stopped) setStatus('stopped')
  return log
}
