import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { CATALOGUE } from '../../data/catalogue'
import { canAccept, itemsFromQuote, liveStatus, quoteFor, validityLabel, type PriceCard } from '../../lib/chat/offers'
import type { ChatRole, QuoteCard } from '../../lib/chat/types'
import { STATUS_EMOJI } from '../../lib/emoji'
import { spring } from '../../lib/motion'
import { formatSAR } from '../../lib/pricing'
import Button from '../ui/Button'
import Emoji from '../ui/Emoji'

/**
 * A host's offer or a vendor's quote in a thread (CH-H, PM-HANDOFF §2.2 rule 6, mock 15).
 * - The sender drafts it (Send offer / Send quote; a quote's quantities can be edited first).
 * - The renter accepts a live one: an offer opens Book with the question's values, a quote adds its
 *   items to the plan. An offer lasts 24 h and a quote 3 days once sent; then it reads "Expired".
 * The renter never sees the other side's draft (Thread.tsx hides it). Prices carry no emoji.
 */
export default function OfferCard({
  card,
  viewer,
  from,
  senderName,
  renterName,
  vendorId,
  onSend,
  onChange,
  onAccept,
  onContinue,
  onAskNew,
}: {
  card: PriceCard
  viewer: ChatRole
  /** Who sent it: the host ('owner') or a vendor. */
  from: ChatRole
  senderName: string
  renterName: string
  /** The thread's vendor, for editing a quote's quantities. */
  vendorId?: string
  onSend: () => void
  /** A draft quote's new lines (Edit). */
  onChange: (card: QuoteCard) => void
  onAccept: () => void
  /** After accepting: go on to Book. */
  onContinue: () => void
  onAskNew: () => void
}) {
  const [editing, setEditing] = useState(false)
  const mine = viewer === from
  const status = liveStatus(card)
  const isOffer = card.type === 'offer'
  const noun = isOffer ? 'offer' : 'quote'
  const renterFirst = renterName.split(' ')[0]
  const title = mine ? `Your ${noun} · ${status === 'expired' ? 'sent' : status}` : `${isOffer ? 'Offer' : 'Quote'} from ${isOffer ? senderName.split(' ')[0] : senderName}`

  const pill =
    status === 'draft' ? <Pill tone="aurora"><Emoji char={STATUS_EMOJI['quote-needed']} />Not sent</Pill>
    : status === 'accepted' ? <Pill tone="good"><Emoji char={STATUS_EMOJI.confirmed} />{isOffer ? 'Accepted' : mine ? 'Added to the plan' : 'In your plan'}</Pill>
    : status === 'expired' ? <Pill tone="muted">Expired</Pill>
    : <Pill tone="wait"><Emoji char={STATUS_EMOJI.requested} />{validityLabel(card)}</Pill>

  const note = status === 'draft'
    ? isOffer
      ? `${renterFirst} can accept it for 24 h. Nothing is booked until they sign and pay.`
      : `${renterFirst} can add it to the plan for 3 days. Masa7a pays you one working day after the event.`
    : !mine && status === 'sent'
      ? isOffer
        ? 'Accepting opens your booking with these details. Nothing is booked until you sign and pay.'
        : 'Adding it puts these items in your plan. You pay when you book.'
      : !mine && status === 'expired'
        ? `This ${noun} has expired. Ask ${isOffer ? senderName.split(' ')[0] : senderName} for a new one.`
        : null

  return (
    <motion.div
      className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
      initial={{ opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={spring.snappy}
    >
      <article aria-label={`${title}, ${status === 'sent' ? validityLabel(card) : status}`} className="w-full max-w-[92%] rounded-card border border-line bg-white p-4 text-ink shadow-[var(--shadow-1)]">
        <div className="flex items-center justify-between gap-3">
          <h3 className="min-w-0 font-display text-[18px] font-semibold leading-6">{title}</h3>
          {pill}
        </div>

        {card.type === 'offer' ? (
          <>
            <p className="mt-2 font-display text-[28px] font-bold leading-9 tabular-nums"><bdi>{formatSAR(card.amountSAR)}</bdi></p>
            <p className="text-[15px] leading-[21px] text-slate"><bdi>{card.detail}</bdi></p>
            <p className="mt-1 text-[14px] leading-5 text-slate">For the space. The 5% service fee is added at checkout.</p>
          </>
        ) : (
          <QuoteLines card={card} editing={editing && status === 'draft'} vendorId={vendorId} onChange={onChange} />
        )}

        {note && <p className="mt-2 text-[15px] leading-[21px] text-slate">{note}</p>}

        {mine && status === 'draft' && (
          <div className="mt-3 flex items-center gap-2">
            <Button variant="primary" className="flex-1 whitespace-nowrap" onClick={() => { setEditing(false); onSend() }}>Send {noun}</Button>
            {!isOffer && <Button variant="link" onClick={() => setEditing((e) => !e)}>{editing ? 'Done' : 'Edit'}</Button>}
          </div>
        )}
        {!mine && canAccept(card) && (
          <Button variant="primary" className="mt-3 w-full" onClick={onAccept}>{isOffer ? 'Accept and book' : 'Add to my plan'}</Button>
        )}
        {!mine && status === 'accepted' && (
          <Button variant="secondary" className="mt-3 w-full" onClick={onContinue}>{isOffer ? 'Continue booking' : 'Review booking'}</Button>
        )}
        {!mine && status === 'expired' && (
          <Button variant="ghost" className="mt-2" onClick={onAskNew}>Ask for a new one</Button>
        )}
      </article>
    </motion.div>
  )
}

function Pill({ tone, children }: { tone: 'good' | 'wait' | 'muted' | 'aurora'; children: ReactNode }) {
  const bg = tone === 'good' ? 'bg-mint-tint' : tone === 'wait' ? 'bg-sky-tint' : tone === 'muted' ? 'bg-ink/8' : ''
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1 text-[14px] font-semibold ${tone === 'aurora' ? 'text-deep' : 'text-ink'} ${bg}`}
      style={tone === 'aurora' ? { backgroundImage: 'var(--sr-gradient-aurora)' } : undefined}
    >
      {children}
    </span>
  )
}

/** A quote's lines and total; in Edit, each line gets − and + (prices follow the plan's own rules). */
function QuoteLines({ card, editing, vendorId, onChange }: { card: QuoteCard; editing: boolean; vendorId?: string; onChange: (card: QuoteCard) => void }) {
  const items = vendorId ? itemsFromQuote(card, vendorId) : []
  const step = (i: number, by: number) => {
    const next = items.map((l, j) => {
      if (j !== i) return l
      const item = CATALOGUE.find((x) => x.id === l.itemId)
      const qty = Math.min(item?.maxQty ?? Infinity, Math.max(item?.minQty ?? 1, l.qty + by * (item?.unit === 'person' ? 10 : 1)))
      return { ...l, qty }
    })
    onChange({ ...quoteFor(next), status: card.status })
  }
  return (
    <dl className="mt-2 space-y-1.5 text-[16px] leading-6">
      {card.lines.map((l, i) => (
        <div key={l.label}>
          <div className="flex items-center justify-between gap-3">
            <dt className="min-w-0"><bdi>{l.label}</bdi></dt>
            <dd className="shrink-0 font-semibold tabular-nums"><bdi>{formatSAR(l.amountSAR)}</bdi></dd>
          </div>
          {editing && items[i] && (
            <dd className="mt-1 flex gap-2">
              <button type="button" aria-label={`Fewer: ${l.label}`} onClick={() => step(i, -1)} className="focus-ring pressable grid h-11 w-14 place-items-center rounded-full border border-line text-[20px]">−</button>
              <button type="button" aria-label={`More: ${l.label}`} onClick={() => step(i, 1)} className="focus-ring pressable grid h-11 w-14 place-items-center rounded-full border border-line text-[20px]">+</button>
            </dd>
          )}
        </div>
      ))}
      <div className="flex justify-between gap-3 border-t border-line pt-2">
        <dt>Total</dt>
        <dd className="font-semibold tabular-nums"><bdi>{formatSAR(card.totalSAR)}</bdi></dd>
      </div>
    </dl>
  )
}
