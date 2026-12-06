import { motion } from 'motion/react'
import { forwardRef, type ReactNode } from 'react'
import { spring } from '../../lib/motion'
import Button from '../ui/Button'

/**
 * One row on Review & sign. It turns mint-green with a drawn tick once its step is done,
 * and always has a Change / Open button (no dead ends).
 */
const ReviewRow = forwardRef<HTMLElement, {
  title: string
  done: boolean
  /** One line under the title: what is set, or what is still needed. */
  summary: ReactNode
  action?: string
  onAction?: () => void
  children?: ReactNode
  /** Rows without a check (price, cancellation) never turn green. */
  plain?: boolean
  highlight?: boolean
}>(function ReviewRow({ title, done, summary, action, onAction, children, plain = false, highlight = false }, ref) {
  return (
    <section
      ref={ref}
      aria-label={title}
      className={`rounded-card border p-4 transition-colors duration-300 ${
        !plain && done ? 'border-accent/45 bg-mint-tint' : highlight ? 'border-accent bg-white shadow-1' : 'border-line bg-white'
      }`}
    >
      <div className="flex items-start gap-3">
        {!plain && <Tick done={done} />}
        <div className="min-w-0 flex-1">
          <h2 className="font-body text-[17px] font-semibold leading-6 text-ink">{title}</h2>
          <div className="text-[15px] leading-5 text-slate">{summary}</div>
        </div>
        {action && onAction && (
          <Button variant="link" onClick={onAction} className="-my-1 -mr-1 shrink-0 !px-3 text-[15px]">
            {action}
          </Button>
        )}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </section>
  )
})

export default ReviewRow

function Tick({ done }: { done: boolean }) {
  return (
    <span className={`mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${done ? 'border-accent bg-accent' : 'border-line'}`} aria-hidden="true">
      {done && (
        <svg width="14" height="14" viewBox="0 0 14 14">
          <motion.path d="M3 7.5l2.6 2.6L11 4.5" fill="none" stroke="var(--c-white)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ ...spring.snappy, delay: 0.05 }} />
        </svg>
      )}
    </span>
  )
}
