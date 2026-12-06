import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { STATUS_EMOJI, ACCESS_EMOJI } from '../../lib/emoji'
import { dayLabel, maskLabel, splitMasked } from '../../lib/chat/rules'
import type {
  AccessCard,
  AvailabilityCard,
  ChangeRequestCard,
  ChatRole,
  Message,
  ProofCard,
  Thread,
} from '../../lib/chat/types'
import { spring } from '../../lib/motion'
import Button from '../ui/Button'
import Emoji from '../ui/Emoji'
import Icon from '../ui/Icon'

/**
 * The structured messages of a person-to-person thread (CH-C, PM-HANDOFF §2.2–§2.4):
 * system notes, change requests, access details, proofs, availability, and a read-only view of
 * quotes and offers (drawn by OfferCard, CH-H). Chat never changes a booking by itself: a change is
 * a request card the host answers. Prices never carry emoji.
 */

const card = 'w-full rounded-card border border-line bg-white p-4 text-ink shadow-[var(--shadow-1)]'

/** Pops in like a bubble. */
function CardShell({ mine, children, label }: { mine: boolean; children: ReactNode; label: string }) {
  return (
    <motion.div
      className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
      initial={{ opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={spring.snappy}
    >
      <article aria-label={label} className={`${card} max-w-[92%]`}>{children}</article>
    </motion.div>
  )
}

/** A centred system note. Notes about a confirmation carry ✅; the enquiry note stays plain. */
export function SystemNote({ text, plain = false }: { text: string; plain?: boolean }) {
  if (plain) return <p className="mx-auto max-w-[88%] py-1 text-center text-[15px] leading-[21px] text-slate">{text}</p>
  const emoji = /confirmed|approved/i.test(text) ? STATUS_EMOJI.confirmed : /waiting/i.test(text) ? STATUS_EMOJI.requested : /suggested/i.test(text) ? STATUS_EMOJI['time-suggested'] : undefined
  return (
    <motion.p
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={spring.snappy}
      className="mx-auto my-1 w-fit max-w-[90%] rounded-full bg-mint-tint px-3.5 py-1.5 text-center text-[14px] font-semibold leading-[19px] text-ink"
    >
      <Emoji char={emoji} />
      <BdiRefs text={text} />
    </motion.p>
  )
}

/** Wraps refs (MS7-2048) and times (15:00, 3:00 pm) in <bdi>, so they read right inside Arabic text. */
export function BdiRefs({ text }: { text: string }) {
  const parts = text.split(/(MS7-\d{3,5}|\b\d{1,2}:\d{2}(?:\s?[ap]m)?)/i)
  return <>{parts.map((p, i) => (i % 2 ? <bdi key={i}>{p}</bdi> : p))}</>
}

/** Message text with hidden contacts drawn as a lock chip ("number hidden until booked"). */
export function MaskedText({ text, thread }: { text: string; thread: Thread }) {
  const label = maskLabel(thread)
  return (
    <>
      {splitMasked(text).map((p, i) =>
        p.type === 'text' ? (
          <BdiRefs key={i} text={p.value} />
        ) : (
          <span key={i} className="mx-0.5 inline-flex items-center gap-1 rounded-full bg-sky-tint px-2.5 py-0.5 align-middle text-[15px] font-semibold leading-[20px] text-ink">
            <Icon name="lock" size={16} />
            {label.replace('hidden', 'contact hidden')}
          </span>
        ),
      )}
    </>
  )
}

/** One card message. `viewer` decides which actions show (the renter approves a proof; the host answers a request). */
export function ThreadCard({
  message,
  thread,
  viewer,
  otherName,
  onUpdate,
  onRequestBook,
  onChangeDates,
  onAskChange,
}: {
  message: Message
  thread: Thread
  viewer: ChatRole
  otherName: string
  onUpdate: (patch: Partial<NonNullable<Message['card']>>) => void
  onRequestBook: () => void
  onChangeDates: () => void
  onAskChange: () => void
}) {
  const c = message.card
  if (!c) return null
  const mine = message.from === viewer
  switch (c.type) {
    case 'changeRequest':
      return <ChangeRequest c={c} mine={mine} viewer={viewer} thread={thread} otherName={otherName} onUpdate={onUpdate} />
    case 'access':
      return <Access c={c} mine={mine} />
    case 'proof':
      return <Proof c={c} mine={mine} viewer={viewer} onUpdate={onUpdate} onAskChange={onAskChange} />
    case 'availability':
      return <Availability c={c} mine={mine} viewer={viewer} onRequestBook={onRequestBook} onChangeDates={onChangeDates} />
    case 'quote':
    case 'offer':
      // Drawn by OfferCard (CH-H), which knows who may send or accept them.
      return null
  }
}

function Pill({ tone, children }: { tone: 'good' | 'wait' | 'muted'; children: ReactNode }) {
  const bg = tone === 'good' ? 'bg-mint-tint' : tone === 'wait' ? 'bg-sky-tint' : 'bg-ink/8'
  return <span className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 text-[14px] font-semibold text-ink ${bg}`}>{children}</span>
}

function time(iso: string) {
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function ChangeRequest({ c, mine, viewer, thread, otherName, onUpdate }: { c: ChangeRequestCard; mine: boolean; viewer: ChatRole; thread: Thread; otherName: string; onUpdate: (p: Partial<ChangeRequestCard>) => void }) {
  const host = viewer === 'owner' ? 'you' : otherName.split(' ')[0]
  const ref = thread.context.bookingRef
  const status =
    c.status === 'approved' ? <Pill tone="good"><Emoji char={STATUS_EMOJI.confirmed} />Approved</Pill>
    : c.status === 'declined' ? <Pill tone="muted">Declined</Pill>
    : <Pill tone="wait"><Emoji char={STATUS_EMOJI.requested} />{viewer === 'owner' ? 'Needs your answer' : `Waiting for ${host}`}</Pill>
  const decided = c.decidedAt ? ` ${c.status === 'approved' ? 'Approved' : 'Declined'} by ${host} at ` : ''
  return (
    <CardShell mine={mine} label={`Change request: ${c.title}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-[18px] font-semibold leading-6">{c.title}</h3>
        {status}
      </div>
      <p className="mt-1 text-[15px] leading-[21px] text-slate">
        A change request{ref ? <> on <bdi>{ref}</bdi></> : ''}.{decided && c.decidedAt ? <>{decided}<bdi>{time(c.decidedAt)}</bdi>.</> : ''} {c.detail?.replace(/^A change request on MS7-\d+\.\s*/, '') ?? ''}
      </p>
      {viewer === 'owner' && c.status === 'pending' && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="primary" className="whitespace-nowrap" onClick={() => onUpdate({ status: 'approved' })}>Approve</Button>
          <Button variant="secondary" className="whitespace-nowrap" onClick={() => onUpdate({ status: 'declined' })}>Decline</Button>
        </div>
      )}
    </CardShell>
  )
}

function Access({ c, mine }: { c: AccessCard; mine: boolean }) {
  return (
    <CardShell mine={mine} label={c.title}>
      <h3 className="font-display text-[18px] font-semibold leading-6"><Emoji char={ACCESS_EMOJI.details} />{c.title}</h3>
      <p className="mt-1 text-[15px] leading-[21px] text-slate"><BdiRefs text={c.detail} /></p>
    </CardShell>
  )
}

function Proof({ c, mine, viewer, onUpdate, onAskChange }: { c: ProofCard; mine: boolean; viewer: ChatRole; onUpdate: (p: Partial<ProofCard>) => void; onAskChange: () => void }) {
  const [top, main, sub] = c.lines
  return (
    <CardShell mine={mine} label={`Proof: ${c.title}`}>
      <div className="-mx-1.5 -mt-1.5 flex min-h-[150px] flex-col items-center justify-center rounded-[12px] bg-deep px-4 py-6 text-center">
        {top && <p className="text-[13px] font-semibold uppercase tracking-[0.22em] text-mint">{top}</p>}
        {main && <p className="mt-1 font-display text-[26px] font-bold leading-8 text-paper">{main}</p>}
        {sub && <p className="mt-1 text-[13px] font-semibold uppercase tracking-[0.22em] text-mint">{sub}</p>}
      </div>
      <h3 className="mt-3 font-display text-[17px] font-semibold leading-6">{c.title}</h3>
      <p className="text-[15px] leading-[21px] text-slate">{c.detail}</p>
      {c.status === 'pending' && viewer === 'renter' ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="primary" className="flex-1 whitespace-nowrap" onClick={() => onUpdate({ status: 'approved' })}>Approve</Button>
          <Button variant="secondary" className="flex-1 whitespace-nowrap" onClick={() => { onUpdate({ status: 'changes' }); onAskChange() }}>Ask for a change</Button>
        </div>
      ) : (
        <p className="mt-3">
          {c.status === 'approved' ? <Pill tone="good"><Emoji char={STATUS_EMOJI.confirmed} />Approved</Pill>
            : c.status === 'changes' ? <Pill tone="wait"><Emoji char={STATUS_EMOJI['quote-needed']} />Change asked</Pill>
            : <Pill tone="wait"><Emoji char={STATUS_EMOJI.requested} />Waiting for approval</Pill>}
        </p>
      )}
    </CardShell>
  )
}

function Availability({ c, mine, viewer, onRequestBook, onChangeDates }: { c: AvailabilityCard; mine: boolean; viewer: ChatRole; onRequestBook: () => void; onChangeDates: () => void }) {
  const day = dayLabel(c.date).replace(/^\w+ /, '')
  return (
    <CardShell mine={mine} label={`${day} is ${c.free ? 'free' : 'taken'}`}>
      <h3 className="font-display text-[18px] font-semibold leading-6"><bdi>{day}</bdi> is {c.free ? 'free' : 'taken'}</h3>
      <p className="mt-1 text-[15px] leading-[21px] text-slate">{c.detail}</p>
      {viewer === 'renter' && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {c.free && <Button variant="primary" className="flex-1 whitespace-nowrap" onClick={onRequestBook}>Request to book</Button>}
          <Button variant="ghost" className="whitespace-nowrap" onClick={onChangeDates}>Change dates</Button>
        </div>
      )}
    </CardShell>
  )
}
