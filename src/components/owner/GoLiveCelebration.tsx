import confetti from 'canvas-confetti'
import { useEffect } from 'react'
import { useReduceMotion } from '../shell/ReduceMotion'

/**
 * The only confetti in the app (DECISION-BRIEF §4–5): one short burst when an owner's space
 * goes live. Payment success elsewhere stays calm. Off under Reduce motion (OS setting or the
 * /demo switch). Colours come from the brand tokens (Mint, Cyan, Light Mint, Cloud).
 *
 *   <GoLiveCelebration fire={liveCount} />   // fires each time `fire` goes up from 0
 */
function brandColours(): string[] {
  const css = getComputedStyle(document.documentElement)
  return ['--sr-mint', '--sr-cyan', '--sr-light-mint', '--sr-cloud'].map((v) => css.getPropertyValue(v).trim()).filter(Boolean)
}

export default function GoLiveCelebration({ fire }: { fire: number }) {
  const reduced = useReduceMotion()
  useEffect(() => {
    if (!fire || reduced) return
    const colors = brandColours()
    const base = { colors, disableForReducedMotion: true, ticks: 160, gravity: 1.1, scalar: 0.9, zIndex: 70 }
    void confetti({ ...base, particleCount: 70, spread: 70, startVelocity: 42, origin: { x: 0.5, y: 0.75 } })
    const t = setTimeout(() => {
      void confetti({ ...base, particleCount: 40, angle: 60, spread: 55, origin: { x: 0, y: 0.8 } })
      void confetti({ ...base, particleCount: 40, angle: 120, spread: 55, origin: { x: 1, y: 0.8 } })
    }, 180)
    return () => clearTimeout(t)
  }, [fire, reduced])
  return null
}
