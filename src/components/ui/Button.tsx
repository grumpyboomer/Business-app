import { motion, type HTMLMotionProps } from 'motion/react'
import { forwardRef, useCallback, type ReactNode, type Ref } from 'react'
import { hapticRef } from '../../lib/haptics'
import { press, spring } from '../../lib/motion'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'ink' | 'link' | 'danger'
export type ButtonSize = 'md' | 'lg'

/** Each variant is a utility in styles/index.css, which also holds the one disabled rule. */
const VARIANT: Record<ButtonVariant, string> = {
  /** Aurora, Deep Ink text. At most ONE per screen. */
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  /** Solid Deep Ink with Cloud text: the main button where the background is itself Aurora. */
  ink: 'btn-ink',
  /** A text link that acts ("Change", "See all"): accent text, 44 px tall hit area. */
  link: 'btn-link',
  /** Destructive (Sign out, Cancel booking): danger text on the line outline. Never the primary. */
  danger: 'btn-danger',
}

/** md = at least 44 px tall (the default); lg = 52 px, the pinned call to action. */
const SIZE: Record<ButtonSize, string> = {
  md: 'min-h-11',
  lg: 'min-h-[52px]',
}

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Full width and 52 px tall (size lg): the pinned call to action at the bottom of a screen or sheet. */
  block?: boolean
  /** Arm an iOS haptic tick on real taps (lib/haptics.ts). Use sparingly. */
  haptic?: boolean
  children?: ReactNode
}

function mergeRefs<T>(...refs: (Ref<T> | undefined)[]) {
  return (el: T | null) => {
    for (const r of refs) {
      if (typeof r === 'function') r(el)
      else if (r) (r as { current: T | null }).current = el
    }
  }
}

/** True for `disabled` and for aria-disabled true/"true": both get the same look and no press. */
export function isOff(disabled: unknown, ariaDisabled: unknown): boolean {
  return Boolean(disabled) || ariaDisabled === true || ariaDisabled === 'true'
}

/**
 * The shell button: brand class + press scale 0.97 + optional haptic. Use it for every action.
 * `whileTap` follows <MotionConfig>, so Reduce motion keeps the press as an instant change.
 * Disabled (or aria-disabled, which still lets onClick explain what is missing) gets no press
 * and no hover lift; the look comes from the variant's utility.
 */
const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', block = false, haptic = false, className = '', type = 'button', children, ...rest },
  ref,
) {
  const off = isOff(rest.disabled, rest['aria-disabled'])
  const armHaptic = useCallback((el: HTMLButtonElement | null) => {
    if (haptic) hapticRef(el)
  }, [haptic])
  const sizing = block ? 'h-[52px] w-full' : SIZE[size]
  return (
    <motion.button
      ref={mergeRefs(ref, armHaptic)}
      type={type}
      whileTap={off ? undefined : press}
      transition={spring.snappy}
      className={`${VARIANT[variant]} ${sizing} ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  )
})

export default Button
