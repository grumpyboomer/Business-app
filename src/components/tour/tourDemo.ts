/**
 * Hand-off between the two halves of the 'space.tour' autopilot step:
 *  - LookAround (on the space page) registers the step: it opens the tour with
 *    `{ state: { demo: true } }` and waits here until the guided tour ends;
 *  - TourPage plays the guided tour and calls endDemoTour() when it finishes or is stopped.
 */
let pending: (() => void) | null = null

export function waitForDemoTour(signal: AbortSignal, timeoutMs = 45000): Promise<void> {
  pending?.()
  return new Promise((resolve) => {
    const done = () => {
      window.clearTimeout(timer)
      signal.removeEventListener('abort', done)
      if (pending === done) pending = null
      resolve()
    }
    const timer = window.setTimeout(done, timeoutMs)
    signal.addEventListener('abort', done)
    pending = done
  })
}

export function endDemoTour(): void {
  pending?.()
}

/** After the AI hotspot sends the visitor back: scroll the space page to its set-up preview. */
export function scrollToSetupPreview(reduced: boolean, delayMs = 480): void {
  window.setTimeout(() => {
    const el = document.getElementById('setup-preview')
    el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
  }, delayMs)
}
