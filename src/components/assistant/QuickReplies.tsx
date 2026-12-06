import { motion } from 'motion/react'
import { isArabic } from '../../lib/assistant'
import { press, spring, stagger } from '../../lib/motion'

/**
 * Quick-reply chips above the message field: one row that scrolls sideways. After a reply that
 * suggests follow-ups, those come first.
 */
export default function QuickReplies({ items, onPick, disabled }: { items: string[]; onPick: (text: string) => void; disabled?: boolean }) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain px-4 pb-2 [scrollbar-width:none]" role="group" aria-label="Quick questions">
      {items.map((q, i) => (
        <motion.button
          key={q}
          type="button"
          dir={isArabic(q) ? 'rtl' : 'ltr'}
          onClick={() => onPick(q)}
          disabled={disabled}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...spring.snappy, delay: Math.min(i, 6) * stagger }}
          whileTap={disabled ? undefined : press}
          className="focus-ring min-h-11 shrink-0 whitespace-nowrap rounded-full border border-line bg-white px-4 text-[15px] font-semibold text-ink disabled:opacity-45"
        >
          {q}
        </motion.button>
      ))}
    </div>
  )
}
