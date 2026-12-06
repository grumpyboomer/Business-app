import { AnimatePresence, motion } from 'motion/react'
import { useId, useState, type ReactNode } from 'react'
import { useReduceMotion } from './shell/ReduceMotion'

/**
 * A row that opens and closes its content (4 Dec: Baraa wants rules, permits and cancellation
 * folded so the space page is shorter). The title is a real button with aria-expanded; the
 * content slides open (no slide under Reduce motion).
 */
export default function Fold({ title, children, className = '', titleClassName = 'text-[16px] font-semibold', defaultOpen = false }: {
  title: ReactNode
  children: ReactNode
  className?: string
  titleClassName?: string
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const reduced = useReduceMotion()
  const id = useId()
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={`focus-ring flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left text-ink ${titleClassName}`}
      >
        <span>{title}</span>
        <motion.svg
          width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"
          className="shrink-0 text-slate"
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: reduced ? 0 : 0.25, ease: [0.65, 0, 0.35, 1] }}
        >
          <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </motion.svg>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.3, ease: [0.65, 0, 0.35, 1] }}
            className="overflow-hidden"
          >
            <div className="pb-3">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
