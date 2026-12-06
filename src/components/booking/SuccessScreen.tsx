import { motion } from 'motion/react'
import { useReduceMotion } from '../shell/ReduceMotion'

/**
 * Success (E §8): a soft Aurora wash, a drawn check (600 ms), "Booking confirmed" and the
 * reference. Calm: no confetti on a payment. The pass below springs up after it (Pass page).
 */
export default function SuccessScreen({ reference }: { reference: string }) {
  const reduced = useReduceMotion()
  return (
    <div className="relative overflow-hidden px-5 pb-4 pt-6 text-center" role="status" aria-live="polite">
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-full"
        style={{ background: 'var(--sr-gradient-aurora)', maskImage: 'linear-gradient(to bottom, black, transparent)', WebkitMaskImage: 'linear-gradient(to bottom, black, transparent)' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.28 }}
        transition={{ duration: reduced ? 0 : 0.6 }}
      />
      <div className="relative mx-auto flex size-16 items-center justify-center rounded-full text-deep" style={{ background: 'var(--sr-gradient-aurora)' }}>
        <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
          <motion.path
            d="M7 15.5l5.5 5.5L23.5 9"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: reduced ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.6, ease: [0.65, 0, 0.35, 1], delay: 0.1 }}
          />
        </svg>
      </div>
      <h1 className="relative mt-3 font-display text-[26px] font-bold leading-8">Booking confirmed</h1>
      <p className="relative text-[15px] text-slate">Ref <span className="font-semibold tabular-nums text-ink">{reference}</span> · demo booking, no real charge</p>
    </div>
  )
}
