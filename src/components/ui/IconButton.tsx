import { motion, type HTMLMotionProps } from 'motion/react'
import { forwardRef, type ReactNode } from 'react'
import { press, spring } from '../../lib/motion'
import { isOff } from './Button'

export interface IconButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  /** Required: icon buttons have no visible text. */
  label: string
  children: ReactNode
  /** 'plain' (default), 'glass' over photos, 'tint' on cards. */
  tone?: 'plain' | 'glass' | 'tint'
}

const TONE = {
  plain: 'text-ink',
  glass: 'glass text-ink',
  tint: 'bg-mint-tint text-ink',
} as const

/**
 * Round 44 × 44 icon button with press feedback. Same disabled rule as Button: `disabled` or
 * aria-disabled fades it to 45%, with no press scale and no hover tint.
 */
const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, tone = 'plain', className = '', type = 'button', children, ...rest },
  ref,
) {
  const off = isOff(rest.disabled, rest['aria-disabled'])
  const state = off ? 'cursor-not-allowed opacity-45' : tone === 'plain' ? 'hover:bg-ink/5' : ''
  return (
    <motion.button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      whileTap={off ? undefined : press}
      transition={spring.snappy}
      className={`focus-ring inline-flex size-11 shrink-0 items-center justify-center rounded-full ${TONE[tone]} ${state} ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  )
})

export default IconButton
