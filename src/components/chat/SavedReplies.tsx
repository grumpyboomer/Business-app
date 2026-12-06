import { useEffect, useRef, useState } from 'react'
import { draftReply, savedRepliesFor } from '../../lib/chat/smartHelp'
import type { ChatRole, Message, Thread } from '../../lib/chat/types'
import AiTag from '../ai/AiTag'
import Sheet from '../shell/Sheet'

/**
 * Smart help above the thread composer (CH-I, PM-HANDOFF mock 08): "✦ Draft a reply" and "Saved replies".
 *
 * Both only put words in the composer through `onFill`; the person reads, edits and taps Send
 * themselves (decision 7). Nothing here sends a message or writes in the thread.
 * - Saved replies: the viewer's role list, with {name} and {date} filled from the thread.
 * - ✦ Draft a reply: Claude suggests a reply in the viewer's own words (live), or a canned draft
 *   offline. The note under the row says it is an AI suggestion to check before sending.
 */
export default function SavedReplies({ thread, messages, viewer, onFill, disabled = false }: {
  thread: Thread
  messages: Message[]
  viewer: ChatRole
  /** Puts the words in the composer (Composer's `focus(text)`). Never sends. */
  onFill: (text: string) => void
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [drafting, setDrafting] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])
  // A new thread starts without the note.
  useEffect(() => setNote(null), [thread.id])

  const draft = async () => {
    if (drafting) return
    abort.current?.abort()
    const ctl = new AbortController()
    abort.current = ctl
    setDrafting(true)
    setNote(null)
    const d = await draftReply(thread, messages, viewer, ctl.signal)
    if (ctl.signal.aborted) return
    setDrafting(false)
    onFill(d.text)
    setNote('AI suggestion. Check it and change anything before you tap Send.')
  }

  const replies = savedRepliesFor(thread, viewer)

  return (
    <>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none]" role="group" aria-label="Help with your reply">
        <button
          type="button"
          onClick={draft}
          disabled={disabled || drafting}
          aria-busy={drafting}
          className="focus-ring flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-accent-tint px-4 text-[15px] font-semibold text-ink disabled:opacity-60"
        >
          <AiTag />
          {drafting ? 'Drafting…' : 'Draft a reply'}
        </button>
        <button
          type="button"
          onClick={() => setOpen(true)}
          disabled={disabled}
          className="focus-ring min-h-11 shrink-0 whitespace-nowrap rounded-full border border-line bg-white px-4 text-[15px] font-semibold text-ink disabled:opacity-45"
        >
          Saved replies
        </button>
      </div>
      {note && <p className="pb-1.5 text-[13px] leading-[18px] text-slate" aria-live="polite">{note}</p>}

      <Sheet open={open} onClose={() => setOpen(false)} title="Saved replies">
        <p className="pb-3 text-[15px] text-slate">Tap one to put it in your message. You can change it before you send.</p>
        <ul className="space-y-2 pb-3">
          {replies.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  setNote(null)
                  onFill(r.text)
                }}
                className="focus-ring w-full rounded-card border border-line bg-white p-4 text-left"
              >
                <span className="label block">{r.label}</span>
                <span className="mt-1 block text-[15px] leading-[21px] text-ink" dir="auto">{r.text}</span>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  )
}
