import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { spring } from '../../lib/motion'
import { initialsOf } from '../Avatar'

/**
 * One chat bubble in Aurora brand colours (not iMessage blue):
 * - the visitor's bubbles: the accent tint with ink text, on the right (only Send carries the Aurora gradient, 05 P1-10);
 * - the assistant's bubbles: a white card (dark surface in dark mode) with ink text, on the left.
 * Bubbles spring up from the bottom; under Reduce motion <MotionConfig> leaves only the fade.
 *
 * Person-to-person threads (Chat section, UI-C3) reuse it with three optional extras: `who`, the
 * other person's name above their bubble; `avatar`, a 28 px slot beside it (`<BubbleAvatar>` or a
 * photo); and `meta`, a small line under it ("10:21", "Delivered 10:31"). With none of them set the
 * bubble renders exactly as before, so the assistant's bubbles do not change.
 */
export default function Bubble({
  from,
  lang = 'en',
  children,
  wide = false,
  who,
  avatar,
  meta,
}: {
  from: 'you' | 'bot'
  lang?: 'en' | 'ar'
  children: ReactNode
  /** Let the bubble use more of the width (it holds cards). */
  wide?: boolean
  /** The sender's name, shown above the bubble (the other side of a person-to-person thread). */
  who?: string
  /** Beside the bubble, at its foot: the sender's avatar. Pass an empty fragment to keep the gap in a run of bubbles. */
  avatar?: ReactNode
  /** Under the bubble: the time, "Delivered" and so on. */
  meta?: ReactNode
}) {
  const mine = from === 'you'
  const rtl = lang === 'ar'
  const bubble = (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      lang={lang}
      className={`${who || avatar !== undefined || meta ? 'max-w-full' : wide ? 'max-w-[92%]' : 'max-w-[82%]'} px-4 py-2.5 text-[16px] leading-[22px] ${
        mine
          ? 'rounded-[20px] rounded-br-[6px] bg-accent-tint text-ink'
          : 'rounded-[20px] rounded-bl-[6px] border border-line bg-white text-ink shadow-[var(--shadow-1)]'
      } ${rtl ? 'text-right' : ''}`}
    >
      {children}
    </div>
  )
  const extras = Boolean(who) || avatar !== undefined || Boolean(meta)
  return (
    <motion.div
      className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={spring.snappy}
      style={{ transformOrigin: mine ? '100% 100%' : '0% 100%' }}
    >
      {extras ? (
        <div className={`flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''} ${wide ? 'max-w-[92%]' : 'max-w-[82%]'}`}>
          {avatar !== undefined && (
            <span className={`size-7 shrink-0 ${meta ? 'mb-[22px]' : ''}`} aria-hidden="true">
              {avatar}
            </span>
          )}
          <div className={`flex min-w-0 flex-col ${mine ? 'items-end' : 'items-start'}`}>
            {who && <span className="mb-1 px-3 text-[13px] font-semibold leading-[18px] text-slate">{who}</span>}
            {bubble}
            {meta && <span className="mt-1 px-3 text-[13px] leading-[18px] text-slate">{meta}</span>}
          </div>
        </div>
      ) : (
        bubble
      )}
    </motion.div>
  )
}

/** Initials in a tinted circle, for `avatar` when a person has no photo ("Dana Print House" → "DP", "Majed Al-Qahtani" → "MQ"). */
export function BubbleAvatar({ name, src }: { name: string; src?: string }) {
  if (src) return <img src={src} alt="" className="size-7 rounded-full object-cover" />
  const initials = initialsOf(name)
  return <span className="grid size-7 place-items-center rounded-full bg-sky-tint text-[11px] font-semibold text-ink">{initials}</span>
}
