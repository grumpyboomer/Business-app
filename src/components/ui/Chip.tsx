import { motion, type HTMLMotionProps } from 'motion/react'
import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { press, spring } from '../../lib/motion'
import Emoji from './Emoji'

export type ChipSize = 'md' | 'sm'
export type ChipTone = 'mint' | 'ink'

export interface ChipProps extends Omit<HTMLMotionProps<'button'>, 'children' | 'onClick'> {
  children: ReactNode
  selected?: boolean
  onClick?: () => void
  disabled?: boolean
  /** Small leading icon or emoji-free glyph. */
  icon?: ReactNode
  /** An emoji from lib/emoji.ts, shown before the label (decorative, aria-hidden). */
  emoji?: string
  /** md: 44 px (default). sm: 36 px visible with a 44 px hit area, for dense rows over a map or photo. */
  size?: ChipSize
  /** mint (default): selected is solid Mint. ink: selected is solid Deep Ink, for map filters. */
  tone?: ChipTone
  /** Opens a picker: adds a small chevron and aria-haspopup="dialog" (not a toggle). */
  menu?: boolean
  className?: string
}

const SIZE: Record<ChipSize, string> = {
  md: 'min-h-11 px-4 text-[15px]',
  // 36 px visible; the ::before pseudo-element grows the hit area to 44 px (WCAG 2.5.8, HIG 44 pt).
  sm: "relative h-9 px-3 text-[14px] before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']",
}

const SELECTED: Record<ChipTone, string> = {
  mint: 'border-transparent bg-mint text-deep',
  // bg-ink / text-white swap in dark mode too, so it stays the strongest chip in both themes.
  ink: 'border-ink bg-ink text-white',
}

/**
 * Pill chip. Toggle chips pass `selected` (announced with aria-pressed); inside a ChipGroup the
 * chip is a radio. Selected = solid Mint with Deep Ink text (DESIGN.md "Must have" pills), or solid
 * ink with `tone="ink"`; unselected = white with a line border. UI-8 adds `size`, `tone`, `emoji`
 * and `menu`.
 */
export default function Chip({
  children,
  selected,
  onClick,
  disabled,
  icon,
  emoji,
  size = 'md',
  tone = 'mint',
  menu = false,
  className = '',
  role,
  ...rest
}: ChipProps) {
  const toggle = selected !== undefined && !menu && role !== 'radio'
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      role={role}
      aria-pressed={toggle ? selected : undefined}
      aria-checked={role === 'radio' ? Boolean(selected) : undefined}
      aria-haspopup={menu ? 'dialog' : undefined}
      whileTap={disabled ? undefined : press}
      transition={spring.snappy}
      className={`focus-ring inline-flex items-center gap-1.5 rounded-full border font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${SIZE[size]} ${
        selected ? SELECTED[tone] : 'border-line bg-white text-ink'
      } ${className}`}
      {...rest}
    >
      {icon}
      {/* The chip's gap-1.5 (6 px) is the only space between emoji and word. */}
      <Emoji char={emoji} className="me-0!" />
      {children}
      {menu && (
        <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
          <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </motion.button>
  )
}

export interface ChipOption<T extends string> {
  value: T
  label: ReactNode
  emoji?: string
  disabled?: boolean
}

/**
 * Single choice from a row of chips (role="radiogroup"): one tab stop, arrow keys move and
 * select, VoiceOver reads "radio button, 2 of 5". Pass `wrap={false}` for a sideways-scrolling row.
 */
export function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  size = 'md',
  tone = 'mint',
  wrap = true,
  className = '',
}: {
  /** Accessible name of the group, e.g. "Event type". */
  label: string
  options: readonly ChipOption<T>[]
  value: T | null
  onChange: (value: T) => void
  size?: ChipSize
  tone?: ChipTone
  wrap?: boolean
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const enabled = options.filter((o) => !o.disabled)
  const focusIndex = Math.max(0, enabled.findIndex((o) => o.value === value))
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, current: T) => {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']
    if (!keys.includes(e.key) || enabled.length === 0) return
    e.preventDefault()
    const at = enabled.findIndex((o) => o.value === current)
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
    const next = enabled[(at + dir + enabled.length) % enabled.length]
    onChange(next.value)
    requestAnimationFrame(() => ref.current?.querySelector<HTMLButtonElement>(`[data-value="${CSS.escape(next.value)}"]`)?.focus())
  }
  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={label}
      className={`flex gap-2 ${wrap ? 'flex-wrap' : 'overflow-x-auto'} ${size === 'sm' ? 'py-1' : ''} ${className}`}
    >
      {options.map((o) => {
        const on = o.value === value
        return (
          <Chip
            key={o.value}
            role="radio"
            data-value={o.value}
            selected={on}
            emoji={o.emoji}
            size={size}
            tone={tone}
            disabled={o.disabled}
            tabIndex={!o.disabled && enabled[focusIndex]?.value === o.value ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKeyDown(e, o.value)}
            className={wrap ? '' : 'shrink-0'}
          >
            {o.label}
          </Chip>
        )
      })}
    </div>
  )
}
