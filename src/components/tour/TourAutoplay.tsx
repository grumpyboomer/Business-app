import { useEffect, useRef, useState } from 'react'
import AiTag from '../ai/AiTag'
import type { GuidedStep } from '../../data/tours'
import type { PannellumViewer } from './pannellum'

/**
 * Guided Tour: a scripted lookAt + loadScene sequence with captions and a segmented progress bar
 * (Matterport's guided tour, with labels). Tapping or dragging the panorama pauses it.
 *
 * Reduce Motion: no automatic fly-through. The tour becomes manual (Back / Next), and each step
 * cuts to its view with no camera movement. The demo autopilot (`auto`) still advances by itself,
 * with cuts instead of moves.
 */
export interface TourAutoplayProps {
  viewer: PannellumViewer | null
  steps: GuidedStep[]
  reduced: boolean
  /** Advance by itself even under Reduce motion (demo autopilot). */
  auto?: boolean
  /** Pause from outside (a drag on the panorama). */
  paused: boolean
  onPausedChange: (paused: boolean) => void
  onFinish: (completed: boolean) => void
}

const MOVE_MS = 1500

/** Moves the viewer to a step; resolves when it has arrived (or after a safety timeout). */
export function goToStep(viewer: PannellumViewer, step: GuidedStep, animate: boolean): Promise<void> {
  return new Promise((resolve) => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      resolve()
    }
    const safety = window.setTimeout(finish, animate ? MOVE_MS + 2500 : 2500)
    const end = () => {
      window.clearTimeout(safety)
      finish()
    }
    try {
      if (viewer.getScene() !== step.scene) {
        const onLoad = () => {
          viewer.off('load', onLoad)
          end()
        }
        viewer.on('load', onLoad)
        viewer.loadScene(step.scene, step.pitch, step.yaw, step.hfov ?? viewer.getHfov())
      } else if (animate) {
        viewer.lookAt(step.pitch, step.yaw, step.hfov ?? viewer.getHfov(), MOVE_MS, end)
      } else {
        viewer.lookAt(step.pitch, step.yaw, step.hfov ?? viewer.getHfov(), false)
        end()
      }
    } catch {
      end()
    }
  })
}

export default function TourAutoplay({ viewer, steps, reduced, auto = false, paused, onPausedChange, onFinish }: TourAutoplayProps) {
  const manual = reduced && !auto
  const [index, setIndex] = useState(0)
  const [arrived, setArrived] = useState(false)
  const finishRef = useRef(onFinish)
  finishRef.current = onFinish
  const step = steps[index]

  // Move to the current step.
  useEffect(() => {
    if (!viewer || !step) return
    let cancelled = false
    setArrived(false)
    try {
      viewer.stopAutoRotate()
    } catch {
      /* not loaded yet */
    }
    goToStep(viewer, step, !reduced).then(() => !cancelled && setArrived(true))
    return () => {
      cancelled = true
    }
  }, [viewer, step, reduced])

  // Hold, then advance (not in manual mode, not while paused).
  useEffect(() => {
    if (!arrived || manual || paused) return
    const id = window.setTimeout(() => {
      if (index + 1 < steps.length) setIndex(index + 1)
      else finishRef.current(true)
    }, step.holdMs)
    return () => window.clearTimeout(id)
  }, [arrived, manual, paused, index, steps.length, step])

  if (!step) return null
  const n = steps.length

  return (
    <>
      {/* Segmented progress, under the top bar */}
      <div className="pointer-events-none absolute inset-x-4 z-20 flex gap-1" style={{ top: 'calc(var(--safe-top) + 62px)' }} role="progressbar" aria-label="Guided tour" aria-valuemin={1} aria-valuemax={n} aria-valuenow={index + 1} aria-valuetext={`Step ${index + 1} of ${n}`}>
        {steps.map((s, i) => (
          <span key={i} className="h-1 flex-1 overflow-hidden rounded-full" style={{ background: 'color-mix(in srgb, var(--sr-cloud) 30%, transparent)' }}>
            <span
              key={i === index ? `run-${index}-${arrived}` : 'idle'}
              className="tour-progress-fill block h-full w-full"
              style={
                i < index
                  ? { transform: 'scaleX(1)' }
                  : i > index
                    ? { transform: 'scaleX(0)' }
                    : manual || reduced
                      ? { transform: 'scaleX(1)' }
                      : {
                          transform: 'scaleX(0)',
                          animation: `tour-fill ${arrived ? s.holdMs : MOVE_MS + s.holdMs}ms linear forwards`,
                          animationPlayState: paused ? 'paused' : 'running',
                        }
              }
            />
          </span>
        ))}
      </div>
      <style>{'@keyframes tour-fill{from{transform:scaleX(0)}to{transform:scaleX(1)}}'}</style>

      {/* Caption + controls, above the mode bar */}
      <div
        className="tour-scrim absolute inset-x-3 z-20 mx-auto max-w-[480px] rounded-2xl p-4"
        style={{ bottom: 'calc(max(var(--safe-bottom), 12px) + 94px)' }}
        aria-live="polite"
      >
        <div className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-mint">
          <span>Guided tour · {index + 1} of {n}</span>
          {step.ai && <AiTag />}
        </div>
        <p className="mt-1.5 text-[17px] leading-6 text-paper">{step.caption}</p>
        <div className="mt-3 flex items-center gap-2">
          {manual ? (
            <>
              <button
                type="button"
                className="focus-ring pressable min-h-11 rounded-full border border-paper/50 px-4 text-[15px] font-semibold text-paper disabled:opacity-40"
                onClick={() => setIndex(Math.max(0, index - 1))}
                disabled={index === 0}
              >
                Back
              </button>
              <button
                type="button"
                className="focus-ring pressable min-h-11 rounded-full bg-paper px-5 text-[15px] font-semibold text-deep"
                onClick={() => (index + 1 < n ? setIndex(index + 1) : finishRef.current(true))}
              >
                {index + 1 < n ? 'Next' : 'Done'}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="focus-ring pressable min-h-11 rounded-full bg-paper px-5 text-[15px] font-semibold text-deep"
              onClick={() => onPausedChange(!paused)}
            >
              {paused ? 'Play' : 'Pause'}
            </button>
          )}
          <button
            type="button"
            className="focus-ring pressable ml-auto min-h-11 rounded-full px-3 text-[15px] font-semibold text-paper"
            onClick={() => finishRef.current(false)}
          >
            End tour
          </button>
        </div>
      </div>
    </>
  )
}
