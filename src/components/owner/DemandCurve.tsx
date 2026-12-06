import { motion } from 'motion/react'
import AiTag from '../ai/AiTag'
import { useId, useMemo, useRef, useState, type PointerEvent } from 'react'
import { bookedHoursAt, clampToCurve, demandBand, demandCurve, type DemandBand } from '../../lib/priceSuggestion'
import { spring } from '../../lib/motion'
import { formatSAR } from '../../lib/pricing'

/**
 * The owner's AI price on an EXAMPLE demand curve (DECISION-BRIEF §3, top-10 #10; Robinhood scrub).
 * Drag or tap anywhere on the chart to move the price along the curve; the parent shows the
 * price as a NumberFlow digit roll. The mint area is example booked hours a month at each
 * price, the dashed line the example payout; the "Suggested" mark sits where the payout peaks.
 *
 * Accessible twin: a visually hidden range input (arrow keys, VoiceOver swipe). The − / + buttons
 * on the price screen are the tap alternative to dragging and carry the haptic tick.
 */

const W = 340
const H = 190
const PAD = { l: 10, r: 10, t: 34, b: 30 }
const PLOT_W = W - PAD.l - PAD.r
const PLOT_H = H - PAD.t - PAD.b

export interface DemandCurveProps {
  /** The AI suggestion for the season shown (SAR per hour). */
  suggested: number
  season: 'busy' | 'quiet'
  /** The owner's current hourly price. */
  price: number
  onChange: (price: number) => void
  commissionRate: number
  /** Real touch on the chart (stops the autopilot's control, nothing else). */
  onScrubStart?: () => void
}

const BAND_TEXT: Record<DemandBand, string> = {
  high: 'Books fast',
  steady: 'Steady demand',
  low: 'Books slowly',
}

export default function DemandCurve({ suggested, season, price, onChange, commissionRate, onScrubStart }: DemandCurveProps) {
  const gradientId = useId()
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; moved: boolean } | null>(null)
  const [scrubbing, setScrubbing] = useState(false)

  const curve = useMemo(() => demandCurve(suggested, season, commissionRate), [suggested, season, commissionRate])
  const { min, max } = curve
  const baseHours = curve.points[0]?.hours ?? 1
  const maxPayout = Math.max(...curve.points.map((p) => p.payout))

  const xOf = (p: number) => PAD.l + ((p - min) / (max - min)) * PLOT_W
  const yHours = (h: number) => PAD.t + (1 - h / baseHours) * PLOT_H
  const yPayout = (v: number) => PAD.t + (1 - v / maxPayout) * PLOT_H * 0.92 + PLOT_H * 0.08

  const demandPath = curve.points.map((p, k) => `${k ? 'L' : 'M'}${xOf(p.price).toFixed(1)},${yHours(p.hours).toFixed(1)}`).join('')
  const areaPath = `${demandPath}L${xOf(max).toFixed(1)},${PAD.t + PLOT_H}L${xOf(min).toFixed(1)},${PAD.t + PLOT_H}Z`
  const payoutPath = curve.points.map((p, k) => `${k ? 'L' : 'M'}${xOf(p.price).toFixed(1)},${yPayout(p.payout).toFixed(1)}`).join('')

  const shown = clampToCurve(price, suggested)
  const hx = xOf(shown)
  const hy = yHours(bookedHoursAt(shown, suggested, season))
  const sx = xOf(suggested)
  const sy = yHours(bookedHoursAt(suggested, suggested, season))
  const band = demandBand(shown, suggested)

  const priceAt = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return shown
    const svgX = ((clientX - rect.left) / rect.width) * W
    return clampToCurve(min + ((svgX - PAD.l) / PLOT_W) * (max - min), suggested)
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { id: e.pointerId, x: e.clientX, moved: false }
    onScrubStart?.()
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    if (!d.moved && Math.abs(e.clientX - d.x) > 4) {
      d.moved = true
      setScrubbing(true)
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // Pointer already gone: keep following moves without capture.
      }
    }
    if (d.moved) onChange(priceAt(e.clientX))
  }
  const end = (e: PointerEvent<HTMLDivElement>, tap: boolean) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    if (tap && !d.moved) onChange(priceAt(e.clientX))
    drag.current = null
    setScrubbing(false)
  }

  const hoursNow = Math.round(bookedHoursAt(shown, suggested, season))

  return (
    <div className="relative rounded-[16px] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
      <div
        ref={box}
        className="relative select-none"
        style={{ touchAction: 'pan-y' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => end(e, true)}
        onPointerCancel={(e) => end(e, false)}
        aria-hidden="true"
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full overflow-visible">
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--c-accent)" stopOpacity="0.32" />
              <stop offset="100%" stopColor="var(--c-accent)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Baseline and quarter grid */}
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1={PAD.l} x2={W - PAD.r} y1={PAD.t + PLOT_H * f} y2={PAD.t + PLOT_H * f} stroke="var(--c-line)" strokeWidth="1" />
          ))}
          <line x1={PAD.l} x2={W - PAD.r} y1={PAD.t + PLOT_H} y2={PAD.t + PLOT_H} stroke="var(--c-slate)" strokeOpacity="0.5" strokeWidth="1" />

          {/* Example demand (area) and example payout (dashed) */}
          <path d={areaPath} fill={`url(#${gradientId})`} />
          <path d={demandPath} fill="none" stroke="var(--c-accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          <path d={payoutPath} fill="none" stroke="var(--c-ink)" strokeOpacity="0.55" strokeWidth="1.6" strokeDasharray="4 4" />

          {/* AI "Suggested" mark: where the example payout peaks */}
          <line x1={sx} x2={sx} y1={PAD.t - 6} y2={PAD.t + PLOT_H} stroke="var(--c-ink)" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="2 3" />
          <circle cx={sx} cy={sy} r="4.5" fill="var(--c-white)" stroke="var(--c-ink)" strokeWidth="2" />

          {/* Scrub handle */}
          <motion.g initial={false} animate={{ x: hx, y: hy }} transition={scrubbing ? { duration: 0 } : spring.snappy}>
            <line x1="0" x2="0" y1={PAD.t - hy - 2} y2={PAD.t + PLOT_H - hy} stroke="var(--c-accent)" strokeWidth="1.5" />
            <motion.circle
              key={band}
              r="15"
              fill="var(--c-accent)"
              initial={{ opacity: 0.35, scale: 0.6 }}
              animate={{ opacity: 0.14, scale: 1 }}
              transition={spring.bouncy}
            />
            <circle r="9" fill="var(--c-white)" stroke="var(--c-accent)" strokeWidth="3" />
          </motion.g>

          {/* x axis: the price range */}
          <text x={PAD.l} y={H - 8} fontSize="11" fill="var(--c-slate)">{formatSAR(min)}</text>
          <text x={W - PAD.r} y={H - 8} fontSize="11" fill="var(--c-slate)" textAnchor="end">{formatSAR(max)}</text>
        </svg>
        <span
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-line bg-white px-1.5 py-1 text-[12px] font-semibold leading-4 text-ink shadow-1"
          style={{ left: `${(Math.min(Math.max(sx, PAD.l + 48), W - PAD.r - 48) / W) * 100}%`, top: `${((PAD.t - 18) / H) * 100}%` }}
        >
          <AiTag>Suggested</AiTag>
        </span>
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[13px] leading-[18px] text-slate">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-[3px] w-4 rounded-full bg-accent" />
          Booked hours a month
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block w-4 border-t-2 border-dashed border-ink/55" />
          Your payout
        </span>
        <span className="font-semibold text-ink" aria-live="polite">
          {BAND_TEXT[band]} · about {hoursNow} h a month
        </span>
      </div>

      <label className="sr-only">
        Hourly price on the demand curve
        <input
          type="range"
          min={min}
          max={max}
          step={curve.step}
          value={shown}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-valuetext={`${formatSAR(shown)} an hour. ${BAND_TEXT[band]}, about ${hoursNow} booked hours a month.`}
        />
      </label>
    </div>
  )
}
