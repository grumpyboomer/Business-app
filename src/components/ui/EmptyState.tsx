import type { ReactNode } from 'react'
import { EMPTY_EMOJI, type EmptyEmojiKey } from '../../lib/emoji'
import Emoji from './Emoji'

export interface EmptyStateProps {
  /** A key of EMPTY_EMOJI as `empty.<key>` ('empty.saved', 'empty.orders', 'empty.earnings'…). Leave it out for errors. */
  emoji?: `empty.${EmptyEmojiKey}`
  title: ReactNode
  /** One line: say what to do next. */
  body?: ReactNode
  /** Optional next step, usually one <Button>. Nothing is rendered without it. */
  action?: ReactNode
  /** White card with a line border (default), or plain on the page. */
  card?: boolean
  className?: string
}

/**
 * One empty state for every role (UI-5, P0-8; HIG Writing: say what to do next, give a button):
 * a 48 px emoji, a 20 px title, one line of body and an optional action.
 *
 *   <EmptyState emoji="empty.orders" title="Nothing new" body="Orders from Masa7a bookings land here." />
 *   <EmptyState emoji="empty.saved" title="No saved spaces yet" body="Tap the heart on a space to keep it here while you plan."
 *     action={<Button variant="primary" onClick={…}>Explore spaces</Button>} />
 */
export default function EmptyState({ emoji, title, body, action, card = true, className = '' }: EmptyStateProps) {
  const char = emoji ? EMPTY_EMOJI[emoji.slice('empty.'.length) as EmptyEmojiKey] : undefined
  return (
    <div className={`flex flex-col items-center px-6 py-10 text-center ${card ? 'card' : ''} ${className}`}>
      {char && <Emoji char={char} size="hero" className="mb-3" />}
      <h2 className="font-display text-[20px] font-semibold leading-7 text-ink">{title}</h2>
      {body && <p className="mt-1 max-w-[34ch] text-[15px] leading-[21px] text-slate">{body}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  )
}
