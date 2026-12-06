import { motion } from 'motion/react'
import { spring } from '../../lib/motion'
import { useReduceMotion } from '../shell/ReduceMotion'

/**
 * The 3-dot typing indicator in an assistant bubble. The dots rise in turn while the scripted
 * reply "types" (about a second, so well under the 5 s loop limit). Static under Reduce motion.
 */
export default function TypingDots() {
  const reduced = useReduceMotion()
  return (
    <motion.div
      className="flex justify-start"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={spring.snappy}
      role="status"
      aria-label="The assistant is typing"
    >
      <span className="inline-flex h-10 items-center gap-1.5 rounded-[20px] rounded-bl-[6px] border border-line bg-white px-4 shadow-[var(--shadow-1)]">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            aria-hidden="true"
            className="size-2 rounded-full"
            style={{ backgroundImage: 'var(--sr-gradient-aurora)' }}
            animate={reduced ? { opacity: 0.7 } : { y: [0, -4, 0], opacity: [0.45, 1, 0.45] }}
            transition={reduced ? { duration: 0 } : { duration: 0.9, repeat: 4, delay: i * 0.15, ease: 'easeInOut' }}
          />
        ))}
      </span>
    </motion.div>
  )
}
