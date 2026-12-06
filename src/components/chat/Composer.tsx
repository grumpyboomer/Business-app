import { forwardRef, useImperativeHandle, useRef, useState, type FormEvent, type ReactNode } from 'react'
import QuickReplies from '../assistant/QuickReplies'

/**
 * The thread composer (CH-C): quick replies that scroll sideways above a pill field and the
 * Aurora send button, pinned to the bottom above the home indicator. Quick replies either send
 * their words or run an action (the thread decides; see Thread.tsx). Enter sends.
 * The placeholder keeps "Message (English or العربية)" for renters (PM-HANDOFF §2.5).
 */
export interface ComposerHandle {
  /** Puts words in the field (or keeps what is there) and focuses it. */
  focus: (text?: string) => void
}

const Composer = forwardRef<ComposerHandle, {
  placeholder: string
  quick: string[]
  onPick: (label: string) => void
  onSend: (text: string) => void
  disabled?: boolean
  /** A short line above the field, e.g. why a contact detail was hidden. */
  hint?: string | null
  /** Smart help under the quick replies (CH-I): ✦ Draft a reply and Saved replies. */
  help?: ReactNode
}>(function Composer({ placeholder, quick, onPick, onSend, disabled = false, hint, help }, ref) {
  const [draft, setDraft] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useImperativeHandle(ref, () => ({
    focus: (text) => {
      if (text !== undefined) setDraft(text)
      input.current?.focus()
    },
  }))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const t = draft.trim()
    if (!t || disabled) return
    onSend(t)
    setDraft('')
  }
  return (
    <div className="sticky bottom-0 z-10 border-t border-line bg-cloud/95 px-4 pt-2.5 backdrop-blur-md" style={{ paddingBottom: 'max(var(--safe-bottom), 10px)' }}>
      {quick.length > 0 && <QuickReplies items={quick} onPick={onPick} disabled={disabled} />}
      {help}
      {hint && <p className="pb-1.5 text-[13px] leading-[18px] text-slate" aria-live="polite">{hint}</p>}
      <form onSubmit={submit} className="flex items-center gap-2 pb-1">
        <label htmlFor="thread-input" className="sr-only">Message</label>
        <input
          ref={input}
          id="thread-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          dir="auto"
          enterKeyHint="send"
          placeholder={placeholder}
          autoComplete="off"
          disabled={disabled}
          className="input h-11 min-w-0 flex-1 rounded-full px-4 text-[16px]"
        />
        <button
          type="submit"
          disabled={!draft.trim() || disabled}
          aria-label="Send"
          className="focus-ring grid size-11 shrink-0 place-items-center rounded-full text-deep transition-opacity duration-150 disabled:opacity-40"
          style={{ backgroundImage: 'var(--sr-gradient-aurora)' }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 19V5M6 11l6-6 6 6" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </form>
    </div>
  )
})

export default Composer
