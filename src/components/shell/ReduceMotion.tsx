import { MotionConfig } from 'motion/react'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useJourney } from '../../state/JourneyContext'

/**
 * Reduce motion = the phone's own setting (prefers-reduced-motion) OR the /demo switch.
 * - Motion components: <MotionConfig reducedMotion="always"> turns transform and layout
 *   animations off (opacity still fades), so most components need nothing extra.
 * - CSS: html[data-reduce-motion] (styles/motion.css) shortens transitions and stops loops.
 * - Anything else (auto-rotate, autoplay, confetti, tilt): check useReduceMotion().
 */

const ReduceMotionContext = createContext(false)

function useOsReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

/** True when the OS setting asks for less motion (independent of the in-app switch). */
export function useOsReduceMotion(): boolean {
  return useOsReducedMotion()
}

export function ReduceMotionProvider({ children }: { children: ReactNode }) {
  const os = useOsReducedMotion()
  const { state } = useJourney()
  const reduced = os || state.demo.reduceMotion
  useEffect(() => {
    if (reduced) document.documentElement.dataset.reduceMotion = ''
    else delete document.documentElement.dataset.reduceMotion
  }, [reduced])
  return (
    <ReduceMotionContext value={reduced}>
      <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>{children}</MotionConfig>
    </ReduceMotionContext>
  )
}

/** True when animations should be replaced by short fades (OS setting or the /demo switch). */
export function useReduceMotion(): boolean {
  return useContext(ReduceMotionContext)
}
