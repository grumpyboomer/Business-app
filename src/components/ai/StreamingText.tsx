import { useEffect, useState } from 'react'
import { useReduceMotion } from '../shell/ReduceMotion'

/**
 * Streams a one-line AI summary or "Why" sentence at about 40 characters per second.
 * Tap to finish. NEVER use for prices, counts or steps (those appear whole).
 * Instant under Reduce motion. Screen readers get the full text at once.
 */
export default function StreamingText({
  text,
  cps = 40,
  className = '',
  onDone,
}: {
  text: string
  cps?: number
  className?: string
  onDone?: () => void
}) {
  const reduced = useReduceMotion()
  const [shown, setShown] = useState(reduced ? text.length : 0)

  useEffect(() => {
    setShown(reduced ? text.length : 0)
  }, [text, reduced])

  useEffect(() => {
    if (shown >= text.length) {
      onDone?.()
      return
    }
    const t = setTimeout(() => setShown((n) => Math.min(text.length, n + 1)), 1000 / cps)
    return () => clearTimeout(t)
    // onDone is a notification only; re-running for a new callback identity is not needed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, text, cps])

  const done = shown >= text.length
  return (
    <span className={className} onClick={() => setShown(text.length)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.slice(0, shown)}
        {!done && <span className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] bg-accent align-baseline" />}
      </span>
    </span>
  )
}
