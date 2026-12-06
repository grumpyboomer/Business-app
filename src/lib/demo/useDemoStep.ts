import { useEffect, useRef } from 'react'
import { registerDemoStep, type DemoStepId, type DemoStepRun } from './bus'

/**
 * Registers a demo step while the calling component is mounted. The latest `run` is always
 * used, so it can close over fresh state without re-registering on every render.
 */
export function useDemoStep(id: DemoStepId, run: DemoStepRun): void {
  const ref = useRef(run)
  ref.current = run
  useEffect(() => registerDemoStep(id, (ctx) => ref.current(ctx)), [id])
}
