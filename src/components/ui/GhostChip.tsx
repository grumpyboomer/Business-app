import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { press, spring } from '../../lib/motion'

/**
 * Dashed "missing detail" chip, e.g. "+ Guests" under the Describe composer. Tapping it opens a
 * picker (usually a Sheet). The label says what is missing; the plus is drawn, not typed.
 */
export default function GhostChip({
  children,
  onClick,
  size = 'md',
  className = '',
}: {
  children: ReactNode
  onClick?: () => void
  /** md: 44 px (default). sm: 36 px visible with a 44 px hit area, like Chip. */
  size?: 'md' | 'sm'
  className?: string
}) {
  const sizing = size === 'sm'
    ? "relative h-9 px-3 text-[14px] before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']"
    : 'min-h-11 px-4 text-[15px]'
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={press}
      transition={spring.snappy}
      className={`focus-ring inline-flex items-center gap-1.5 rounded-full border border-dashed border-slate/60 font-semibold text-slate ${sizing} ${className}`}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {children}
    </motion.button>
  )
}
