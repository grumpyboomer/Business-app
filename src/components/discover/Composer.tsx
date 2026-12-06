import { motion } from 'motion/react'
import { forwardRef } from 'react'
import { press, spring } from '../../lib/motion'
import AiOrb from '../ai/AiOrb'

/**
 * The Describe composer (D §5.1 B1): one large field (17 px, so iOS does not zoom on focus) with
 * a full example sentence as placeholder. Left: the AI orb, idle at 60 %. Right: a mic button that
 * plays the SAMPLE voice request while the field is empty, and a send arrow once there is text.
 * Enter sends (Shift+Enter for a new line).
 */
export interface ComposerProps {
  value: string
  onChange: (text: string) => void
  onSubmit: () => void
  onMic: () => void
  placeholder: string
  /** The sample voice request is playing: the field is read-only and the orb works. */
  listening?: boolean
  canSubmit: boolean
}

const Composer = forwardRef<HTMLTextAreaElement, ComposerProps>(function Composer(
  { value, onChange, onSubmit, onMic, placeholder, listening = false, canSubmit },
  ref,
) {
  const hasText = value.trim().length > 0
  return (
    <div className="card flex items-start gap-3 p-3 focus-within:border-accent">
      <AiOrb working={listening} className={`mt-2.5 ${listening ? '' : 'opacity-60'}`} />
      <label htmlFor="brief-text" className="sr-only">
        Describe your event in one sentence
      </label>
      <textarea
        ref={ref}
        id="brief-text"
        rows={3}
        value={value}
        readOnly={listening}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            if (canSubmit) onSubmit()
          }
        }}
        placeholder={placeholder}
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="on"
        className="min-h-[84px] flex-1 resize-none bg-transparent py-2 text-[17px] leading-6 text-ink placeholder:text-slate/80 focus:outline-none"
      />
      {hasText && !listening ? (
        <motion.button
          key="send"
          type="button"
          onClick={onSubmit}
          disabled={!canSubmit}
          whileTap={press}
          transition={spring.snappy}
          aria-label="Find my spaces"
          className="focus-ring mt-1 grid size-11 shrink-0 place-items-center rounded-full bg-ink text-cloud disabled:opacity-40"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </motion.button>
      ) : (
        <motion.button
          key="mic"
          type="button"
          onClick={onMic}
          disabled={listening}
          whileTap={press}
          transition={spring.snappy}
          aria-label="Say your event instead (simulated voice)"
          className="focus-ring mt-1 grid size-11 shrink-0 place-items-center rounded-full bg-mint-tint text-ink disabled:opacity-50"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
            <path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
          </svg>
        </motion.button>
      )}
    </div>
  )
})

export default Composer
