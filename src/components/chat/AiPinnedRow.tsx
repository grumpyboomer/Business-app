import { Link } from 'react-router-dom'
import { useAssistantPreview } from '../assistant/chatStore'
import { AI_THREAD_ID, type ChatRole } from '../../lib/chat/types'
import { threadPath } from '../../lib/chat/rules'
import AiOrb from '../ai/AiOrb'
import Sparkle from '../ai/Sparkle'
import Icon from '../ui/Icon'

/** What the assistant does for each role (proposal mocks 01–03). */
const BLURB: Record<ChatRole, string> = {
  renter: 'Plan, book, change a date or ask a host for you.',
  owner: 'Reply drafts in your words, prices and today’s checklist.',
  vendor: 'Quote drafts, routes and today’s jobs.',
}

/**
 * The Masa7a assistant, pinned first in Chat for all three roles (CH-B, PM-HANDOFF §2.1): an
 * Aurora-bordered card with the AI orb, the AI tag, a "Pinned" label and up to two nudges.
 * The assistant never counts as a person: its badge shows only for an unseen nudge.
 * Every nudge opens the assistant; nothing is sent until the person taps Send there.
 */
export default function AiPinnedRow({ role, nudges }: { role: ChatRole; nudges: string[] }) {
  const preview = useAssistantPreview()
  const to = threadPath(role, AI_THREAD_ID)
  return (
    <div className="ai-pinned mx-4 rounded-card p-[2px]">
      <div className="rounded-[14px] bg-white">
        <Link
          to={to}
          className="focus-ring pressable flex gap-3 rounded-[14px] px-3.5 pb-2 pt-3.5"
          aria-label={`Masa7a assistant, AI, pinned. ${BLURB[role]}${preview.unread ? ` ${preview.unread} new` : ''}`}
        >
          <span className="relative mt-0.5 shrink-0">
            <AiOrb size={48} />
            {preview.unread > 0 && (
              <span className="absolute -right-0.5 -top-0.5 size-3.5 rounded-full border-2 border-white bg-accent" aria-hidden="true" />
            )}
          </span>
          <span className="min-w-0 flex-1" aria-hidden="true">
            <span className="flex items-center gap-2">
              <span className="truncate font-display text-[17px] font-semibold leading-6 text-ink">Masa7a assistant</span>
              <span className="ai-tag shrink-0"><Sparkle /></span>
              <span className="label ms-auto inline-flex shrink-0 items-center gap-1 text-slate">
                <Icon name="pin" size={14} /> Pinned
              </span>
            </span>
            <span className="mt-0.5 block text-[15px] leading-[21px] text-slate">{BLURB[role]}</span>
          </span>
        </Link>
        {nudges.length > 0 && (
          <div className="-mt-0.5 flex gap-2 overflow-x-auto px-3.5 pb-3.5 [scrollbar-width:none]" role="group" aria-label="Ask the assistant">
            {nudges.map((n) => (
              <Link
                key={n}
                to={to}
                className="focus-ring pressable inline-flex min-h-11 shrink-0 items-center rounded-full bg-mint-tint px-3.5 text-[15px] font-semibold text-ink"
              >
                {n}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
