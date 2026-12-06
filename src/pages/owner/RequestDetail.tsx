import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Avatar from '../../components/Avatar'
import { guestThread } from '../../components/chat/entryPoints'
import { StatusPill, TimeLeftPill, dayLong, dayShort, lengthLabel, shortName, timeRange } from '../../components/owner/HostUi'
import { BottomBar, chipClass, Group, OwnerPage, Row } from '../../components/owner/OwnerUi'
import { DEFAULT_HOURS, OWNER_KEYS, ownerTrack, useOwnerMemory, type BookableHours } from '../../components/owner/ownerStore'
import { useHost } from '../../components/owner/useHost'
import { useBanner } from '../../components/shell/Banner'
import { usePageChrome, usePageScroller } from '../../components/shell/PageChrome'
import Sheet from '../../components/shell/Sheet'
import Button from '../../components/ui/Button'
import Emoji from '../../components/ui/Emoji'
import { COMMISSION_RATE, EVENT_TYPE_LABEL, RENTER_SERVICE_FEE_RATE } from '../../config/business'
import { ACCESS_EMOJI, emojiFor, statusEmoji, type VendorEmojiKey } from '../../lib/emoji'
import { spring } from '../../lib/motion'
import { answerByLabel, hostBookedDays, hostSpace } from '../../lib/owner'
import { formatSAR } from '../../lib/pricing'

/**
 * One request or booking (/owner/requests/:id): who is asking, the plan, whether it fits the
 * space, and what it pays. Pending requests get Approve and Decline; the answer is kept in the
 * journey (HostState) so every list updates. After answering, the owner stays here: a result
 * card at the top says what happened and carries Undo (WP-2). Declining needs a reason, and
 * "Those dates are no longer free" really closes the date (Undo reopens it).
 */

const DATES_TAKEN = 'Those dates are no longer free'
const OTHER_REASON = 'Another reason'
const DECLINE_REASONS = [DATES_TAKEN, 'The event doesn’t suit the space', 'Too many guests for the space', OTHER_REASON] as const
const NOTE_MAX = 120
const pct = (r: number) => `${Math.round(r * 100)}%`
/** Add-ons by the vendor category that brings them (for their emoji). */
const ADDON_VENDOR: Record<string, VendorEmojiKey> = {
  Lighting: 'lighting',
  Furniture: 'furniture',
  AV: 'av',
  Security: 'security',
  Cleaning: 'cleaning',
  'Event identity': 'branding',
  'Saudi coffee and dates': 'coffee',
}
/** 'HH:MM' as minutes; '00:00' as an end time is midnight (24:00). */
const minutes = (t: string, end = false) => {
  const m = Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
  return end && m === 0 ? 24 * 60 : m
}

export default function RequestDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const banner = useBanner()
  const scroller = usePageScroller()
  const { all, host, dispatch } = useHost()
  const r = all.find((x) => x.id === id)
  const pending = r?.status === 'pending'
  // "Booking" only once a booking exists; before that (and when declined) it is a request.
  const isBooking = r?.status === 'confirmed' || r?.status === 'completed'
  usePageChrome({ title: isBooking ? 'Booking' : 'Request', tabBar: !pending, footer: !pending })
  const [declineOpen, setDeclineOpen] = useState(false)
  // No reason is picked for the owner: one tap must never record a false reason.
  const [reason, setReason] = useState<string | null>(null)
  const [note, setNote] = useState('')
  // Dates a decline closed, by request id, so Undo reopens exactly those.
  const [closedBy, setClosedBy] = useOwnerMemory<Record<string, string>>(OWNER_KEYS.declineClosed, {})
  const [hours] = useOwnerMemory<BookableHours>(OWNER_KEYS.hostHours, DEFAULT_HOURS)
  // Latest calendar and closed dates, for an Undo pressed from the banner (its closure is older).
  const latest = useRef({ blocked: host.blockedDates, closedBy })
  latest.current = { blocked: host.blockedDates, closedBy }
  const viewed = r?.id
  useEffect(() => {
    if (viewed) ownerTrack('owner_request_viewed', { id: viewed })
  }, [viewed])

  if (!r) {
    return (
      <OwnerPage className="px-6 pt-16 text-center">
        <h1 className="font-display text-[24px] font-bold text-ink">Request not found</h1>
        <p className="mt-2 text-[17px] text-slate">It may have been withdrawn by the guest.</p>
        <Button variant="secondary" className="mt-6" onClick={() => navigate('/owner/requests', { replace: true, state: { back: true } })}>
          Back to requests
        </Button>
      </OwnerPage>
    )
  }

  const space = hostSpace()
  const who = r.status === 'pending' || r.status === 'declined' ? shortName(r.guest.name) : r.guest.name
  const event = EVENT_TYPE_LABEL[r.event]
  const clash = [...hostBookedDays(all).entries()].some(([d, b]) => d === r.date && b.id !== r.id)
  const closed = host.blockedDates.includes(r.date)
  const checks: [boolean, string, string][] = [
    [r.guests <= space.capacity, r.guests <= space.capacity ? 'Fits your space' : 'More guests than your space holds', `${r.guests} of ${space.capacity} guests`],
    [!clash && !closed, clash ? 'You already have a booking that day' : closed ? 'You closed this day' : 'The date is free', dayLong(r.date)],
    r.end
      ? [
          minutes(r.start) >= minutes(hours.from) && minutes(r.end, true) <= minutes(hours.to, true),
          minutes(r.start) >= minutes(hours.from) && minutes(r.end, true) <= minutes(hours.to, true) ? 'Within your hours' : 'Outside your hours',
          `${timeRange(r)} · you open ${hours.from}–${hours.to}`,
        ]
      : [true, 'Within your hours', `${hours.from}–${hours.to}`],
    [r.isPrivate, r.isPrivate ? 'Private, no tickets' : 'Public event', r.isPrivate ? 'No event permit needed' : 'The guest needs a GEA permit; the Masa7a team confirms it'],
  ]

  const guest = shortName(r.guest.name)
  const closedDate = closedBy[r.id]

  // Answer and stay: the result card at the top carries Undo (no jump back to the list).
  const answer = (a: 'approved' | 'declined') => {
    if (a === 'declined' && !reason) return
    const why = a === 'declined' ? (reason === OTHER_REASON && note.trim() ? note.trim() : reason!) : undefined
    dispatch({ type: 'answerRequest', id: r.id, answer: a, reason: why })
    let closes: string | undefined
    if (a === 'declined' && reason === DATES_TAKEN && !host.blockedDates.includes(r.date)) {
      dispatch({ type: 'toggleHostBlocked', date: r.date })
      closes = r.date
      setClosedBy((prev) => ({ ...prev, [r.id]: r.date }))
    }
    setDeclineOpen(false)
    setReason(null)
    setNote('')
    // The banner carries Undo too (it stays 8 s, paused while touched); the result card keeps it after.
    const action = { label: 'Undo', onPress: () => undo(closes) }
    banner.show(
      a === 'approved'
        ? { title: 'Request approved', body: `${guest} can pay now`, icon: 'check', to: `/owner/requests/${r.id}`, action }
        : { title: 'Request declined', body: `${guest} sees other spaces`, icon: 'bell', to: `/owner/requests/${r.id}`, action },
    )
    scroller.current?.scrollTo({ top: 0, behavior: 'smooth' })
    ownerTrack('owner_request_answered', { id: r.id, answer: a, reason: why, closedDate: closes })
  }

  // Back to pending with the same time left; a date the decline closed opens again.
  const undo = (closes?: string) => {
    const id = r.id
    const date = closes ?? latest.current.closedBy[id]
    dispatch({ type: 'answerRequest', id, answer: null })
    if (date && latest.current.blocked.includes(date)) dispatch({ type: 'toggleHostBlocked', date })
    setClosedBy((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    banner.hide()
    ownerTrack('owner_request_undone', { id })
  }
  const showResult = r.answeredNow && (r.status === 'confirmed' || r.status === 'declined')

  return (
    <>
      <OwnerPage className="pb-6">
        {/* Result of the owner's answer, with Undo (announced to VoiceOver) */}
        <div role="status" aria-live="polite">
          <AnimatePresence initial={false}>
            {showResult && (
              <motion.section
                key={r.status}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={spring.snappy}
                className={`mx-4 mt-4 rounded-[16px] p-4 ${r.status === 'confirmed' ? 'bg-mint-tint' : 'bg-ink/6'}`}
                aria-label={r.status === 'confirmed' ? 'Approved' : 'Declined'}
              >
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[19px] font-bold leading-6 text-ink">
                      {r.status === 'confirmed' ? (
                        <>
                          <Emoji char={statusEmoji('confirmed')} />
                          Approved — {guest} can pay now
                        </>
                      ) : (
                        <>Declined — {guest} sees other spaces</>
                      )}
                    </p>
                    <p className="mt-1 text-[15px] leading-5 text-slate">
                      {r.status === 'confirmed'
                        ? `It’s in Upcoming. ${dayShort(r.date)} is now booked.`
                        : closedDate
                          ? `We closed ${dayShort(closedDate)} on your calendar.`
                          : 'Your rating isn’t affected.'}
                    </p>
                  </div>
                  <Button variant="secondary" className="shrink-0 px-5" onClick={() => undo()}>
                    Undo
                  </Button>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>

        {/* Guest */}
        <section className="flex items-center gap-4 px-4 pt-4">
          <Avatar seed={r.guest.name} gender={r.guest.gender} name={r.guest.name} size={64} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-[22px] font-bold leading-7 text-ink">{who}</p>
            <p className="text-[15px] leading-5 text-slate">
              {r.track === 'professional' ? `${r.company ?? 'Company'} · CR checked` : 'Verified with Nafath'}
            </p>
            <p className="text-[15px] leading-5 text-slate">Sent {r.sent.toLowerCase() === 'yesterday' || r.sent.endsWith('ago') || r.sent === 'Just now' ? r.sent.toLowerCase() : `on ${r.sent}`}</p>
          </div>
        </section>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={r.status} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring.snappy} className="mt-4 flex flex-wrap items-center gap-2 px-4">
            <StatusPill status={r.status} />
            {r.hoursLeft !== null && <TimeLeftPill hours={r.hoursLeft} />}
            <span className="text-[15px] text-slate tabular-nums">
              {isBooking ? 'Booking' : 'Request'} {r.reference}
            </span>
            {r.answerBy && <p className="w-full text-[15px] leading-5 text-slate tabular-nums">Answer by {answerByLabel(r.answerBy)}</p>}
          </motion.div>
        </AnimatePresence>

        {/* The plan */}
        <section className="card mx-4 mt-4 p-4" aria-label="The event">
          <p className="label">
            {r.track === 'professional' ? 'Professional' : 'Personal'} · {space.name}
          </p>
          <h1 className="mt-1 font-display text-[26px] font-bold leading-8 text-ink">
            <Emoji char={emojiFor('event', r.event)} />
            {event}
          </h1>
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3">
            <div>
              <dt className="text-[13px] font-semibold text-slate">Date</dt>
              <dd className="text-[17px] font-semibold leading-6 text-ink">{dayShort(r.date)}</dd>
            </div>
            <div>
              <dt className="text-[13px] font-semibold text-slate">Time</dt>
              <dd className="text-[17px] font-semibold leading-6 text-ink tabular-nums">
                {timeRange(r)}
              </dd>
            </div>
            <div>
              <dt className="text-[13px] font-semibold text-slate">Guests</dt>
              <dd className="text-[17px] font-semibold leading-6 text-ink tabular-nums">{r.guests}</dd>
            </div>
            <div>
              <dt className="text-[13px] font-semibold text-slate">Length</dt>
              <dd className="text-[17px] font-semibold leading-6 text-ink">{lengthLabel(r)}</dd>
            </div>
          </dl>
          <blockquote className="mt-4 rounded-[14px] rounded-tl-[4px] bg-ink/5 px-4 py-3 text-[17px] leading-6 text-ink">“{r.note}”</blockquote>
          {r.addOns.length > 0 && (
            <div className="mt-4">
              <p className="text-[13px] font-semibold text-slate">Add-ons Masa7a brings</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {r.addOns.map((a) => (
                  <span key={a} className="rounded-full border border-line px-3 py-1 text-[15px] text-ink">
                    <Emoji char={ADDON_VENDOR[a] ? emojiFor('vendor', ADDON_VENDOR[a]) : undefined} />
                    {a}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Does it fit? */}
        {r.bucket !== 'past' && (
          <Group title="Does it fit">
            {checks.map(([ok, title, sub]) => (
              <Row
                key={title}
                leading={
                  <span className={`grid size-7 shrink-0 place-items-center rounded-full ${ok ? 'bg-mint text-deep' : 'bg-ink/10 text-ink'}`} aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      {ok ? <path d="M3.5 8.5l3 3 6-6.5" /> : <path d="M8 4v5M8 12h.01" />}
                    </svg>
                  </span>
                }
                title={title}
                subtitle={sub}
              />
            ))}
          </Group>
        )}

        {/* After the event / declined */}
        {r.status === 'completed' && r.rating && (
          <Group title="Guest review">
            <div className="px-4 py-3">
              <p className="text-[17px] tracking-[0.1em] text-ink" aria-label={`${r.rating} out of 5 stars`}>
                {'★'.repeat(r.rating)}
                <span className="text-slate">{'★'.repeat(5 - r.rating)}</span>
              </p>
              <p className="mt-1 text-[17px] leading-6 text-ink">{r.review}</p>
            </div>
          </Group>
        )}
        {r.status === 'declined' && (
          <Group title="You declined">
            <Row title={r.declineReason ?? 'Not a fit this time.'} subtitle="The guest was shown other spaces." />
          </Group>
        )}

        {/* Money */}
        <Group title={r.status === 'completed' ? 'You earned' : r.status === 'declined' ? 'It would have paid' : 'You get'}>
          <Row title="Booking value" subtitle={`${lengthLabel(r)} at ${formatSAR(r.unit === 'day' ? space.pricePerDay : space.pricePerHour)} / ${r.unit}`} trailing={<span className="tabular-nums text-ink">{formatSAR(r.gross)}</span>} />
          <Row title={`Masa7a commission ${pct(COMMISSION_RATE)}`} trailing={<span className="tabular-nums">− {formatSAR(r.commission)}</span>} />
          <Row title="Your payout" trailing={<span className="font-display text-[20px] font-bold tabular-nums text-accent">{formatSAR(r.payout)}</span>} />
        </Group>
        <p className="mt-2 px-5 text-[13px] leading-[18px] text-slate">
          The guest pays a {pct(RENTER_SERVICE_FEE_RATE)} service fee on top, never from your payout. Our licensed payment partner pays you two working days after the event.
        </p>

        {r.bucket === 'upcoming' && (
          <div className="mt-6 space-y-3 px-4">
            <Button variant="secondary" block onClick={() => navigate(`/owner/chat/${guestThread(r)}`)}>
              <Emoji char={ACCESS_EMOJI.message} />
              Message {r.guest.name.split(' ')[0]}
            </Button>
          </div>
        )}
      </OwnerPage>

      {pending && (
        <BottomBar note={`You get ${formatSAR(r.payout)}. The guest pays only after you approve.`}>
          <div className="flex gap-3">
            <Button variant="secondary" className="h-[52px] flex-1" onClick={() => setDeclineOpen(true)}>
              Decline
            </Button>
            <Button variant="primary" haptic className="h-[52px] flex-[1.6]" onClick={() => answer('approved')}>
              Approve
            </Button>
          </div>
        </BottomBar>
      )}

      <Sheet
        open={declineOpen}
        onClose={() => setDeclineOpen(false)}
        title="Decline this request?"
        footer={
          <>
            <Button variant="secondary" block disabled={!reason} onClick={() => answer('declined')}>
              Decline request
            </Button>
            {!reason && <p className="mt-2 text-center text-[13px] leading-[18px] text-slate">Pick a reason to decline.</p>}
          </>
        }
      >
        <p className="text-[17px] leading-6 text-slate">Tell {guest} why. We show them similar spaces.</p>
        <div role="radiogroup" aria-label="Reason" className="mt-4 flex flex-wrap gap-2 pb-2">
          {DECLINE_REASONS.map((x) => (
            <button key={x} type="button" role="radio" aria-checked={reason === x} onClick={() => setReason(x)} className={chipClass(reason === x)}>
              {x}
            </button>
          ))}
        </div>
        {reason === DATES_TAKEN && (
          <p className="pb-2 text-[15px] leading-5 text-ink">
            {host.blockedDates.includes(r.date) ? `${dayShort(r.date)} is already closed on your calendar.` : `We also close ${dayShort(r.date)} on your calendar, so no one else can ask for it.`}
          </p>
        )}
        {reason === OTHER_REASON && (
          <label className="block pb-2">
            <span className="text-[15px] font-semibold text-ink">Add a note (optional)</span>
            <textarea
              className="input mt-2 min-h-[88px] text-[17px]"
              maxLength={NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))}
              placeholder="A short, kind reason the guest will read"
            />
            <span className="mt-1 block text-right text-[13px] text-slate tabular-nums">
              {note.length}/{NOTE_MAX}
            </span>
          </label>
        )}
      </Sheet>
    </>
  )
}
