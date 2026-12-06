import { motion } from 'motion/react'
import type { KeyboardEvent } from 'react'
import { press, spring } from '../../lib/motion'

/** `value + delta`, kept inside [min, max]. */
export function stepValue(value: number, delta: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value + delta))
}

export interface StepperProps {
  /** What is counted ("Guests"): the accessible name, and shown when `showLabel` is on. */
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  /** md: 44 px buttons (default). sm: 32 px visible buttons that keep a 44 px hit area. */
  size?: 'md' | 'sm'
  /** How the value reads on screen and to VoiceOver ("40 guests", "SAR 350"). */
  format?: (value: number) => string
  /** Show the label on the left of the control (a full row). */
  showLabel?: boolean
  className?: string
}

const SIZE = {
  md: { button: 'size-11', value: 'min-w-12 text-[17px]' },
  sm: { button: "relative size-8 before:absolute before:-inset-1.5 before:content-['']", value: 'min-w-10 text-[15px]' },
} as const

function Glyph({ plus }: { plus: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d={plus ? 'M5 12h14M12 5v14' : 'M5 12h14'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
    </svg>
  )
}

/**
 * One stepper for every role (UI-8, P1-3): − value +, the iOS pattern.
 * The value is a `role="spinbutton"` with min, max and the formatted value, so VoiceOver reads
 * "Guests, 40 guests, adjustable" and swipes or arrow keys change it; the − and + buttons are
 * disabled at the ends and keep at least a 44 pt hit area. Drawn ± at stroke 2, never typed.
 *
 *   <Stepper label="Guests" value={n} min={1} max={500} step={5} onChange={setN} format={(v) => `${v} guests`} />
 */
export default function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max = Number.POSITIVE_INFINITY,
  step = 1,
  size = 'md',
  format = String,
  showLabel = false,
  className = '',
}: StepperProps) {
  const atMin = value <= min
  const atMax = value >= max
  const go = (delta: number) => {
    const next = stepValue(value, delta, min, max)
    if (next !== value) onChange(next)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLSpanElement>) => {
    const map: Record<string, () => void> = {
      ArrowUp: () => go(step),
      ArrowRight: () => go(step),
      ArrowDown: () => go(-step),
      ArrowLeft: () => go(-step),
      PageUp: () => go(step * 10),
      PageDown: () => go(-step * 10),
      Home: () => Number.isFinite(min) && onChange(min),
      End: () => Number.isFinite(max) && onChange(max),
    }
    if (!map[e.key]) return
    e.preventDefault()
    map[e.key]()
  }
  const s = SIZE[size]
  const button = (plus: boolean, off: boolean) => (
    <motion.button
      type="button"
      tabIndex={-1}
      aria-label={`${plus ? 'More' : 'Fewer'} ${label.toLowerCase()}`}
      disabled={off}
      onClick={() => go(plus ? step : -step)}
      whileTap={off ? undefined : press}
      transition={spring.snappy}
      className={`focus-ring grid shrink-0 place-items-center rounded-full border border-line bg-white text-ink disabled:cursor-not-allowed disabled:opacity-45 ${s.button}`}
    >
      <Glyph plus={plus} />
    </motion.button>
  )
  return (
    <div className={`flex items-center gap-3 ${showLabel ? 'min-h-11 justify-between' : ''} ${className}`}>
      {showLabel && <span className="font-semibold text-ink">{label}</span>}
      <div className="flex items-center gap-1.5">
        {button(false, atMin)}
        <span
          role="spinbutton"
          tabIndex={0}
          aria-label={label}
          aria-valuenow={value}
          aria-valuemin={Number.isFinite(min) ? min : undefined}
          aria-valuemax={Number.isFinite(max) ? max : undefined}
          aria-valuetext={format(value)}
          onKeyDown={onKeyDown}
          className={`focus-ring rounded-[8px] text-center font-display font-semibold tabular-nums text-ink ${s.value}`}
        >
          {format(value)}
        </span>
        {button(true, atMax)}
      </div>
      {/* Announces the new value after a tap on − or + (the buttons keep focus, not the value). */}
      <span className="sr-only" aria-live="polite">
        {format(value)}
      </span>
    </div>
  )
}
