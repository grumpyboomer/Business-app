import { motion } from 'motion/react'
import { spring } from '../../lib/motion'

/**
 * Mode bar with text labels: Look · Plan · Tour (· 3D when the tour has a dollhouse).
 * Matterport's icon-only bar is its weak point on touch, so every mode is labelled.
 * Glass pill: one of the at most two glass layers on the tour screen.
 */
export type TourMode = 'look' | 'plan' | 'tour' | '3d'

const ICONS: Record<TourMode, React.ReactNode> = {
  look: (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <ellipse cx="12" cy="12" rx="9" ry="4.2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 3v2M12 19v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </svg>
  ),
  plan: (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M11 4.5v6h-7.5M11 14v5.5M15 10.5h5.5" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  ),
  tour: (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M10 8.5v7l5.5-3.5z" fill="currentColor" />
    </svg>
  ),
  '3d': (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z M4 7.5l8 4.5 8-4.5 M12 12v9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  ),
}

const LABELS: Record<TourMode, string> = { look: 'Look', plan: 'Plan', tour: 'Tour', '3d': '3D' }

export default function ModeBar({ mode, modes, onMode }: { mode: TourMode; modes: TourMode[]; onMode: (m: TourMode) => void }) {
  return (
    <nav aria-label="View mode" className="glass mx-auto flex w-fit items-center gap-1 rounded-full p-1.5 text-ink">
      {modes.map((m) => {
        const on = m === mode
        return (
          <button
            key={m}
            type="button"
            onClick={() => onMode(m)}
            aria-pressed={on}
            className="focus-ring pressable relative flex min-h-[52px] min-w-[64px] flex-col items-center justify-center gap-0.5 rounded-full px-3 text-[12px] font-semibold"
          >
            {on && (
              <motion.span
                layoutId="tour-mode-pill"
                className="absolute inset-0 rounded-full bg-deep"
                transition={spring.snappy}
                aria-hidden="true"
              />
            )}
            <span className={`relative flex flex-col items-center gap-0.5 ${on ? 'text-mint' : ''}`}>
              {ICONS[m]}
              {LABELS[m]}
            </span>
          </button>
        )
      })}
    </nav>
  )
}
