import { useEffect, useState } from 'react'
import type { PannellumViewer } from './pannellum'

/**
 * "Move phone to look" (DECISION-BRIEF §2, agents/C-feature-360.md §2.1).
 * - Shown only when viewer.isOrientationSupported(): Pannellum says yes only over HTTPS on a
 *   mobile user agent, so the laptop frame and http:// LAN addresses never show it.
 * - Calls viewer.startOrientation() synchronously inside the tap: iOS needs the user gesture
 *   for DeviceOrientationEvent.requestPermission(). We never set orientationOnByDefault.
 * - Pannellum calls requestPermission() without a .catch and never reports the answer, so for
 *   the length of that one call we wrap requestPermission to hear "granted" or "denied".
 * - Declined: "Motion access was declined. Drag to look instead."
 */
type PermissionFn = () => Promise<'granted' | 'denied'>
type OrientationCtor = { requestPermission?: PermissionFn }

export default function GyroButton({ viewer, onStart }: { viewer: PannellumViewer | null; onStart?: () => void }) {
  const [supported, setSupported] = useState(false)
  const [active, setActive] = useState(false)
  const [declined, setDeclined] = useState(false)

  useEffect(() => {
    if (!viewer) return
    try {
      setSupported(viewer.isOrientationSupported())
    } catch {
      setSupported(false)
    }
    return () => {
      try {
        viewer.stopOrientation()
      } catch {
        /* viewer destroyed */
      }
    }
  }, [viewer])

  // Dragging stops Pannellum's orientation; follow it so the label stays true.
  useEffect(() => {
    if (!viewer || !active) return
    const id = window.setInterval(() => {
      try {
        if (!viewer.isOrientationActive()) setActive(false)
      } catch {
        setActive(false)
      }
    }, 600)
    return () => window.clearInterval(id)
  }, [viewer, active])

  if (!supported || !viewer) return null

  const start = () => {
    setDeclined(false)
    onStart?.()
    const ctor = (window.DeviceOrientationEvent as unknown as OrientationCtor | undefined) ?? undefined
    const original = ctor?.requestPermission
    let answer: Promise<'granted' | 'denied'> | null = null
    if (ctor && typeof original === 'function') {
      // Wrap for this one synchronous call, then restore at once.
      ctor.requestPermission = () => {
        answer = original.call(ctor).catch(() => 'denied' as const)
        return answer
      }
    }
    try {
      viewer.startOrientation()
    } finally {
      if (ctor && typeof original === 'function') ctor.requestPermission = original
    }
    if (answer) {
      ;(answer as Promise<'granted' | 'denied'>).then((result) => {
        if (result === 'granted') setActive(true)
        else setDeclined(true)
      })
    } else {
      // No permission prompt on this platform (e.g. Android): it is on if Pannellum says so.
      window.setTimeout(() => {
        try {
          if (viewer.isOrientationActive()) setActive(true)
          else setDeclined(true)
        } catch {
          setDeclined(true)
        }
      }, 300)
    }
  }

  const stop = () => {
    try {
      viewer.stopOrientation()
    } catch {
      /* ignore */
    }
    setActive(false)
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={active ? stop : start}
        aria-pressed={active}
        className={`focus-ring pressable inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] font-semibold ${
          active ? 'bg-mint text-deep' : 'tour-scrim'
        }`}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="7" y="3" width="10" height="18" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M3 9c-1.3 2-1.3 4 0 6M21 9c1.3 2 1.3 4 0 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        {active ? 'Motion on · tap to stop' : 'Move phone to look'}
      </button>
      {declined && (
        <p role="status" className="tour-scrim rounded-xl px-3 py-2 text-[14px] leading-5">
          Motion access was declined. Drag to look instead.
        </p>
      )}
    </div>
  )
}
