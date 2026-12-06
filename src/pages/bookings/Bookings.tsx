import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useBanner } from '../../components/shell/Banner'
import { isPast, untilLabel, useRenterBookings } from '../../components/pass/bookingStatus'
import { passDate, passTimes } from '../../components/pass/passData'
import LargeTitle from '../../components/shell/LargeTitle'
import { usePageChrome } from '../../components/shell/PageChrome'
import { useReduceMotion } from '../../components/shell/ReduceMotion'
import SpaceImage from '../../components/SpaceImage'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Emoji from '../../components/ui/Emoji'
import StatusPill from '../../components/ui/StatusPill'
import { readChangeRefs } from '../../components/pass/changeRequests'
import { OCCASIONS } from '../../config/occasions'
import { EVENT_EMOJI } from '../../lib/emoji'
import SegmentedControl from '../../components/ui/SegmentedControl'
import { getSpace } from '../../data/spaces'
import { demoWait } from '../../lib/demo/bus'
import { useDemoStep } from '../../lib/demo/useDemoStep'
import type { ConfirmedBooking } from '../../lib/journey'
import { spring } from '../../lib/motion'
import { useJourney } from '../../state/JourneyContext'

/**
 * The Bookings tab: Upcoming and Past.
 * - Upcoming: the next booking as a full pass, later ones as pass bands under it, then any
 *   cancelled bookings. With nothing coming up, an empty state leads back to Explore.
 * - Past: finished bookings with their rating (or "Rate") and Book again.
 * Tap any booking to open its pass (/bookings/:ref), where it can be changed or cancelled.
 */
type View = 'upcoming' | 'past'

export default function Bookings() {
  usePageChrome({ title: 'Bookings' })
  const { state } = useJourney()
  const navigate = useNavigate()
  const reduced = useReduceMotion()
  const { upcoming, past, cancelled, reviews } = useRenterBookings()
  const [view, setView] = useState<View>('upcoming')
  const open = (b: ConfirmedBooking) => navigate(`/bookings/${b.reference}`)
  // Bookings with a change waiting for the host (BK-D's session key), read once per visit.
  const changed = useMemo(() => readChangeRefs(), [])
  const pill = (b: ConfirmedBooking) => (changed.has(b.reference) ? <StatusPill status="pending" label="Change requested" /> : <StatusPill status="upcoming" />)

  // A pass link with an unknown ref lands here: say so instead of failing silently (P2-6, AC-D4).
  const location = useLocation()
  const banner = useBanner()
  const missingRef = (location.state as { missingRef?: string | null } | null)?.missingRef
  useEffect(() => {
    if (!missingRef) return
    banner.show({ title: `We couldn't find booking ${missingRef}.`, body: 'Your bookings are below.', icon: 'bell', duration: 5000 })
    navigate('.', { replace: true, state: null })
  }, [missingRef]) // eslint-disable-line react-hooks/exhaustive-deps

  // Autopilot: open the pass just booked (newest first in the journey).
  useDemoStep('pass.show', async ({ signal }) => {
    await demoWait(600, signal)
    const newest = state.bookings.find((b) => !isPast(b)) ?? upcoming[0]
    if (newest) open(newest)
  })

  const [next, ...later] = upcoming

  return (
    <section className="pb-6">
      <LargeTitle>Bookings</LargeTitle>
      <div className="px-4">
        <SegmentedControl
          label="Bookings to show"
          value={view}
          onChange={setView}
          className="grid w-full grid-cols-2"
          options={[
            { value: 'upcoming', label: 'Upcoming', count: upcoming.length },
            { value: 'past', label: 'Past', count: past.length },
          ]}
        />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? undefined : { opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          {view === 'upcoming' ? (
            <>
              {next ? (
                <>
                  <p className="label mx-4 mt-6">Next up · {untilLabel(next)}</p>
                  <div className="mt-2 px-4">
                    <PassButton booking={next} onOpen={() => open(next)} full pill={pill(next)} />
                  </div>
                  {later.length > 0 && (
                    <>
                      <p className="label mx-4 mt-6">Later</p>
                      <ul className="mt-2 space-y-2 px-4">
                        {later.map((b) => (
                          <li key={b.reference}><PassButton booking={b} onOpen={() => open(b)} pill={pill(b)} /></li>
                        ))}
                      </ul>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate('/find')}
                    className="focus-ring pressable mx-4 mt-3 flex w-[calc(100%-2rem)] items-center gap-3 rounded-card border border-dashed border-line px-4 py-3 text-left"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mint-tint text-[22px] leading-none text-accent" aria-hidden="true">+</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px] font-semibold text-ink">Plan another event</span>
                      <span className="block text-[14px] text-slate">Describe it and get matched spaces</span>
                    </span>
                    <Chevron className="text-slate" />
                  </button>
                </>
              ) : (
                <EmptyState
                  emoji="empty.bookings"
                  className="mx-4 mt-6"
                  title={past.length || cancelled.length ? 'No upcoming bookings' : 'No bookings yet'}
                  body="Find a warehouse, rooftop or café for your next event. Book by the hour or by the day."
                  action={<Button variant="primary" className="px-6" onClick={() => navigate('/', { state: { tab: true } })}>Find a space</Button>}
                />
              )}

              {cancelled.length > 0 && (
                <>
                  <p className="label mx-4 mt-8">Cancelled</p>
                  <ul className="mx-4 mt-2 divide-y divide-line rounded-card border border-line bg-white">
                    {cancelled.map((b) => <Row key={b.reference} booking={b} onOpen={() => open(b)} plain pill={<StatusPill status="cancelled" label="Cancelled" />} />)}
                  </ul>
                </>
              )}
            </>
          ) : past.length ? (
            <>
              <p className="label mx-4 mt-6">Completed</p>
              <ul className="mx-4 mt-2 divide-y divide-line rounded-card border border-line bg-white">
                {past.map((b) => (
                  <Row key={b.reference} booking={b} onOpen={() => open(b)} pill={<StatusPill status="done" />} note={reviews[b.reference] ? `You rated it ${'★'.repeat(reviews[b.reference])}` : 'Rate your event'} />
                ))}
              </ul>
              <p className="mx-4 mt-3 text-[13px] text-slate">Deposit holds are released within a few days of clean check-out photos.</p>
            </>
          ) : (
            <EmptyState
              emoji="empty.bookings"
              className="mx-4 mt-6"
              title="No past bookings yet"
              body="Events you have held show up here, with their receipts."
              action={<Button variant="primary" className="px-6" onClick={() => navigate('/', { state: { tab: true } })}>Find a space</Button>}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  )
}

/** A booking as a pass: the full card for the next one, the Aurora band only for later ones. */
/** The event a booking is for: emoji and name (BK-E). Nothing for old bookings without one. */
function EventLine({ booking, className = '', plain = false }: { booking: ConfirmedBooking; className?: string; plain?: boolean }) {
  const o = booking.occasion ? OCCASIONS[booking.occasion] : undefined
  if (!o || !booking.occasion) return null
  return (
    <span className={`block truncate ${className}`}>
      {!plain && <Emoji char={EVENT_EMOJI[booking.occasion]} />}
      {o.label}
    </span>
  )
}

function PassButton({ booking, onOpen, full = false, pill }: { booking: ConfirmedBooking; onOpen: () => void; full?: boolean; pill: React.ReactNode }) {
  const space = getSpace(booking.spaceId)
  if (!space) return null
  const { start, end } = passTimes(booking)
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      whileTap={{ scale: 0.98 }}
      transition={spring.snappy}
      className="focus-ring block w-full overflow-hidden rounded-[20px] bg-deep text-left text-paper shadow-2"
      aria-label={`${booking.occasion ? `${OCCASIONS[booking.occasion]?.label}, ` : ''}${space.name}, ${passDate(booking.date)} ${start ?? ''}, ref ${booking.reference}. Open the pass.`}
    >
      <div className="flex items-center gap-2 px-4 py-3 text-deep" style={{ background: 'var(--sr-gradient-aurora)' }}>
        <span className="min-w-0 truncate font-display text-[17px] font-bold">{space.name}</span>
        <span className="ml-auto shrink-0 font-display text-[15px] font-semibold tabular-nums">{passDate(booking.date)}</span>
      </div>
      {full ? (
        <div className="flex items-center gap-3 p-4">
          <SpaceImage space={space} kind="empty" compact className="size-16 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <EventLine booking={booking} className="text-[16px] font-semibold text-paper" />
            <p className="truncate text-[15px] text-paper/75">{space.district} · {space.city}</p>
            <p className="text-[17px] font-semibold tabular-nums">{start && end ? `${start}–${end}` : 'Time to be set'} · {booking.guests ?? '–'} guests</p>
            <p className="text-[13px] tabular-nums text-paper/70">Ref {booking.reference}</p>
            <div className="mt-2">{pill}</div>
          </div>
          <Chevron className="text-paper/60" />
        </div>
      ) : (
        <div className="px-4 py-2.5 text-[15px] text-paper/80">
          <div className="flex items-center gap-2">
            <EventLine booking={booking} className="min-w-0 font-semibold text-paper" />
            <span className="ml-auto shrink-0 text-[13px]">{untilLabel(booking)}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="tabular-nums">{start && end ? `${start}–${end}` : 'Time to be set'} · {booking.guests ?? '–'} guests</span>
            <span className="ml-auto">{pill}</span>
          </div>
        </div>
      )}
    </motion.button>
  )
}

function Row({ booking, onOpen, pill, note, plain = false }: { booking: ConfirmedBooking; onOpen: () => void; pill: React.ReactNode; note?: string; plain?: boolean }) {
  const space = getSpace(booking.spaceId)
  if (!space) return null
  const { start } = passTimes(booking)
  const date = booking.date ? new Date(`${booking.date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Date to be set'
  return (
    <li>
      <button type="button" onClick={onOpen} className="focus-ring pressable flex w-full items-center gap-3 p-3 text-left" >
        <SpaceImage space={space} kind="empty" compact className="size-14 shrink-0 rounded-xl" />
        <span className="min-w-0 flex-1">
          <EventLine booking={booking} plain={plain} className="text-[15px] font-semibold text-ink" />
          <span className="block truncate text-[16px] text-ink">{space.name}</span>
          <span className="block text-[14px] tabular-nums text-slate">{date}{start ? ` · ${start}` : ''} · {booking.guests ?? '–'} guests</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            {pill}
            {note && <span className="text-[14px] font-semibold text-accent">{note}</span>}
          </span>
        </span>
        <Chevron className="text-slate" />
      </button>
    </li>
  )
}

function Chevron({ className = '' }: { className?: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d="M7.5 4.5L13 10l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
