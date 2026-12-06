import { AnimatePresence, motion } from 'motion/react'
import { Link } from 'react-router-dom'
import { SAMPLE_COORDINATOR } from '../../config/business'
import { isArabic, type AssistantAction, type AssistantReply } from '../../lib/assistant'
import { spring } from '../../lib/motion'
import Button from '../ui/Button'
import Bubble from './Bubble'
import type { ChatMessage } from './chatStore'
import SpaceCardInChat from './SpaceCardInChat'
import TypingDots from './TypingDots'
import Sparkle, { SparkleText } from '../ai/Sparkle'

/**
 * The chat thread: bubbles that spring in, example-space cards, demo action buttons, a "Why this
 * answer" link under every assistant reply, and the 3-dot typing indicator. The first message
 * (chatStore) says the assistant is AI and scripted.
 */
export default function ChatThread({
  messages,
  typing,
  onAction,
  onWhy,
}: {
  messages: ChatMessage[]
  typing: boolean
  onAction: (messageId: number, action: AssistantAction) => void
  onWhy: (reply: AssistantReply) => void
}) {
  return (
    <div className="flex flex-col gap-2.5" aria-live="polite" aria-relevant="additions">
      {messages.map((m) => {
        if (m.from === 'you') {
          return (
            <Bubble key={m.id} from="you" lang={isArabic(m.text) ? 'ar' : 'en'}>
              {m.text}
            </Bubble>
          )
        }
        if (m.from === 'note') {
          return (
            <motion.p
              key={m.id}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={spring.snappy}
              className="mx-auto my-1 w-fit max-w-[90%] rounded-full bg-mint-tint px-3.5 py-1.5 text-center text-[13px] font-semibold leading-[18px] text-ink"
            >
              {m.text}
            </motion.p>
          )
        }
        return <BotMessage key={m.id} id={m.id} reply={m.reply} actionDone={m.actionDone} onAction={onAction} onWhy={onWhy} />
      })}
      <AnimatePresence>{typing && <TypingDots key="typing" />}</AnimatePresence>
    </div>
  )
}

function BotMessage({
  id,
  reply,
  actionDone,
  onAction,
  onWhy,
}: {
  id: number
  reply: AssistantReply
  actionDone?: boolean
  onAction: (messageId: number, action: AssistantAction) => void
  onWhy: (reply: AssistantReply) => void
}) {
  const ar = reply.lang === 'ar'
  return (
    <div className="flex flex-col gap-1.5">
      <Bubble from="bot" lang={reply.lang} wide={Boolean(reply.spaces)}>
        {reply.text.map((t, i) => (
          <p key={i} className="mt-2 first:mt-0">
            <SparkleText text={t} />
          </p>
        ))}
        {reply.spaces && (
          <ul className="mt-3 flex flex-col gap-2">
            {reply.spaces.map((s) => (
              <li key={s.id}>
                <SpaceCardInChat card={s} />
              </li>
            ))}
          </ul>
        )}
        {reply.action && (
          <div className="mt-3">
            {actionDone ? (
              <p className="flex min-h-11 items-center gap-2 text-[15px] font-semibold text-accent">
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {ar ? 'تم' : 'Done'}
              </p>
            ) : (
              <Button variant="secondary" block onClick={() => onAction(id, reply.action!)}>
                {reply.action.label}
              </Button>
            )}
          </div>
        )}
        {reply.link && (
          <Link to={reply.link.to} className="focus-ring mt-2 inline-flex min-h-11 items-center gap-1 rounded-full font-semibold text-accent underline underline-offset-4">
            {reply.link.label}
            <span aria-hidden="true">{ar ? '←' : '→'}</span>
          </Link>
        )}
      </Bubble>
      {reply.handoff && (
        <p className="mx-auto mt-1 w-fit rounded-full bg-mint-tint px-3.5 py-1.5 text-center text-[13px] font-semibold text-ink">
          Passed to {SAMPLE_COORDINATOR.name}
        </p>
      )}
      {reply.rule !== 'welcome' && <button
        type="button"
        onClick={() => onWhy(reply)}
        className="focus-ring -my-1 ml-1 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full px-2 text-[13px] font-semibold text-slate"
      >
        <span className="ai-tag"><Sparkle /></span>
        Why this answer
      </button>}
    </div>
  )
}
