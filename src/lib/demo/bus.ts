/**
 * The demo autopilot bus: the ONLY contract between the autopilot script (assistant-demo track,
 * lib/demo/autopilot.ts) and the screens that know how to play their own part.
 *
 * - Each track registers its own steps inside its own files, while the screen is mounted:
 *
 *     useDemoStep('matches.next', async () => { goNext(); await wait(900) })
 *
 * - The autopilot calls runDemoStep(id) in order. A step that is not registered is skipped
 *   with a console note, so tracks can land in any order.
 * - Any real tap (a trusted pointerdown) stops the autopilot; listeners on
 *   onAutopilotInterrupt hear about it. Steps should check `signal.aborted` between waits.
 *
 * Step ids are fixed (DECISION-BRIEF §6). Add new ids only through the parent session.
 */

export const DEMO_STEP_IDS = [
  'describe.sample',
  'describe.submit',
  'matches.next',
  'matches.open',
  'space.preview',
  'space.tour',
  'book.start',
  'book.next',
  'book.pay',
  'pass.show',
  'owner.price.drag',
  'owner.golive',
] as const

export type DemoStepId = (typeof DEMO_STEP_IDS)[number]

/**
 * Where each step registers. The autopilot navigates here first if the step is not registered
 * yet. `null` means "wherever the previous step left the app" (e.g. matches.open opens the
 * space page, where space.preview registers); `fallback` is used if that did not happen.
 */
export const DEMO_STEP_ROUTES: Record<DemoStepId, { route: string | null; fallback: string }> = {
  'describe.sample': { route: '/find', fallback: '/find' },
  'describe.submit': { route: null, fallback: '/find' },
  'matches.next': { route: '/matches', fallback: '/matches' },
  'matches.open': { route: null, fallback: '/matches' },
  'space.preview': { route: null, fallback: '/space/rakah-warehouse' },
  'space.tour': { route: null, fallback: '/space/rakah-warehouse' },
  'book.start': { route: null, fallback: '/space/rakah-warehouse' },
  'book.next': { route: null, fallback: '/book/rakah-warehouse' },
  'book.pay': { route: null, fallback: '/book/rakah-warehouse' },
  'pass.show': { route: null, fallback: '/bookings' },
  'owner.price.drag': { route: '/owner/price', fallback: '/owner/price' },
  'owner.golive': { route: '/owner/verify', fallback: '/owner/verify' },
}

/** A step's body. Resolve when the step's on-screen effect has finished. */
export type DemoStepRun = (ctx: { signal: AbortSignal }) => Promise<void> | void

const steps = new Map<DemoStepId, DemoStepRun>()
const registrationListeners = new Set<() => void>()
const interruptListeners = new Set<() => void>()
const runningListeners = new Set<(running: boolean) => void>()
let controller: AbortController | null = null

/** Registers a step. Returns the unregister function (call it on unmount). Last one wins. */
export function registerDemoStep(id: DemoStepId, run: DemoStepRun): () => void {
  steps.set(id, run)
  registrationListeners.forEach((l) => l())
  return () => {
    if (steps.get(id) === run) steps.delete(id)
  }
}

export function isDemoStepRegistered(id: DemoStepId): boolean {
  return steps.has(id)
}

/** Resolves true once `id` is registered, or false after `timeoutMs`. */
export function waitForDemoStep(id: DemoStepId, timeoutMs = 2500): Promise<boolean> {
  if (steps.has(id)) return Promise.resolve(true)
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      registrationListeners.delete(check)
      clearTimeout(timer)
      resolve(ok)
    }
    const check = () => steps.has(id) && done(true)
    const timer = setTimeout(() => done(false), timeoutMs)
    registrationListeners.add(check)
  })
}

/**
 * Runs one step. Resolves true if it ran, false if it was missing (skipped) or the autopilot
 * was stopped. Never throws: a failing step is logged and counts as skipped.
 */
export async function runDemoStep(id: DemoStepId): Promise<boolean> {
  const run = steps.get(id)
  if (!run) {
    console.info(`[demo] step "${id}" is not registered here; skipped`)
    return false
  }
  const signal = controller?.signal ?? new AbortController().signal
  if (signal.aborted) return false
  try {
    await run({ signal })
    return !signal.aborted
  } catch (err) {
    console.warn(`[demo] step "${id}" failed; skipped`, err)
    return false
  }
}

// --- Autopilot lifecycle (the script itself lives in lib/demo/autopilot.ts) ---------------

/** Starts an autopilot session and returns its AbortSignal. Stops any session already running. */
export function beginAutopilot(): AbortSignal {
  controller?.abort()
  controller = new AbortController()
  runningListeners.forEach((l) => l(true))
  return controller.signal
}

/** Ends the session normally (the script finished). */
export function endAutopilot(): void {
  if (!controller) return
  controller = null
  runningListeners.forEach((l) => l(false))
}

/** Stops the autopilot because the visitor took over (any real tap) or pressed Stop. */
export function interruptAutopilot(): void {
  if (!controller) return
  controller.abort()
  controller = null
  interruptListeners.forEach((l) => l())
  runningListeners.forEach((l) => l(false))
}

export function isAutopilotRunning(): boolean {
  return controller !== null
}

/** Called when a visitor's tap stops the autopilot. Returns the unsubscribe function. */
export function onAutopilotInterrupt(listener: () => void): () => void {
  interruptListeners.add(listener)
  return () => interruptListeners.delete(listener)
}

/** Called whenever the autopilot starts or stops. Returns the unsubscribe function. */
export function onAutopilotChange(listener: (running: boolean) => void): () => void {
  runningListeners.add(listener)
  return () => runningListeners.delete(listener)
}

/** Waits `ms`, resolving early (without throwing) if `signal` aborts. */
export function demoWait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve()
    const t = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(t)
      resolve()
    }, { once: true })
  })
}

/** Test helper: forget every registration and stop any session. */
export function resetDemoBusForTests(): void {
  steps.clear()
  controller?.abort()
  controller = null
}
