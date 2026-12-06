import NumberFlow from '@number-flow/react'
import { useReduceMotion } from '../shell/ReduceMotion'

/**
 * A live SAR amount that rolls its digits when it changes (NumberFlow), e.g. the Plan sheet total.
 * Static under Reduce motion. Whole riyals, like formatSAR.
 */
export default function Money({ value, className = '' }: { value: number; className?: string }) {
  const reduced = useReduceMotion()
  return (
    <NumberFlow
      value={Math.round(value)}
      prefix="SAR "
      locales="en-US"
      format={{ maximumFractionDigits: 0 }}
      animated={!reduced}
      className={`tabular-nums ${className}`}
    />
  )
}
