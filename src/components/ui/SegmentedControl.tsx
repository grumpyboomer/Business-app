import { motion } from 'motion/react'
import { useId } from 'react'
import { spring } from '../../lib/motion'

export interface SegmentOption<T extends string> {
  value: T
  label: string
  /** Shown after the label as " · 3" (one count format everywhere). Leave out, or 0, for none. */
  count?: number
}

export interface SegmentedControlProps<T extends string> {
  /** At most 4 segments on iPhone. */
  options: readonly SegmentOption<T>[]
  value: T
  onChange: (value: T) => void
  /** Accessible name of the group, e.g. "Preview". */
  label: string
  className?: string
}

/**
 * iOS segmented control: a pill track with a sliding thumb. Radio semantics, so arrow keys and
 * VoiceOver work. Instant under Reduce motion (MotionConfig).
 * Every segment is at least 44 px tall with tight side padding, so 4 segments with counts
 * ("Pending · 3") fit at 375 px with no override class (UI-2). In dark mode the track is
 * `paper/12` (the old `white/10` was navy on navy) and the thumb has a light edge.
 */
export default function SegmentedControl<T extends string>({ options, value, onChange, label, className = '' }: SegmentedControlProps<T>) {
  const id = useId()
  // Four segments get 14 px text and 6 px sides, so "Upcoming · 12" and three more fit at 375 px.
  const tight = options.length >= 4
  return (
    <div role="radiogroup" aria-label={label} className={`inline-flex rounded-full bg-ink/8 p-1 dark:bg-paper/12 ${className}`}>
      {options.map((o, i) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
              e.preventDefault()
              const next = options[(i + (e.key === 'ArrowRight' ? 1 : options.length - 1)) % options.length]
              onChange(next.value)
              const group = e.currentTarget.parentElement
              requestAnimationFrame(() => group?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus())
            }}
            className={`focus-ring relative min-h-11 flex-1 whitespace-nowrap rounded-full font-semibold text-ink ${tight ? 'px-1.5 text-[14px]' : 'px-2 text-[15px]'}`}
          >
            {on && (
              <motion.span
                layoutId={`seg-${id}`}
                transition={spring.snappy}
                className="absolute inset-0 rounded-full bg-white shadow-1 dark:bg-[color-mix(in_srgb,var(--sr-cloud)_22%,var(--sr-dark-surface))] dark:shadow-[inset_0_0_0_1px_rgb(245_247_252/0.45)]"
                aria-hidden="true"
              />
            )}
            <span className="relative tabular-nums">
              {o.label}
              {o.count ? ` · ${o.count}` : ''}
            </span>
          </button>
        )
      })}
    </div>
  )
}
