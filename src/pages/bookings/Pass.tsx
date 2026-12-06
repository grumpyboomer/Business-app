import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import SuccessScreen from '../../components/booking/SuccessScreen'
import PeopleOnBooking from '../../components/chat/PeopleOnBooking'
import { syncBookings } from '../../components/chat/inboxStore'
import { PriceLines } from '../../components/booking/PriceSheet'
import ChangeRequestSheet from '../../components/pass/ChangeRequestSheet'
import { useChangeRequests } from '../../components/pass/changeRequests'
import PassCard, { type PassCardHandle } from '../../components/pass/PassCard'
import ScanMode from '../../components/pass/ScanMode'
import { buildIcs, passDate, passTimes, shareCalendar, sharePass } from '../../components/pass/passData'
import { useBanner } from '../../components/shell/Banner'
import { NavBarAction, usePageChrome } from '../../components/shell/PageChrome'
import { useReduceMotion } from '../../components/shell/ReduceMotion'
import Sheet from '../../components/shell/Sheet'
import IconButton from '../../components/ui/IconButton'
import Button from '../../components/ui/Button'
import StatusPill from '../../components/ui/StatusPill'
import BookingServices from '../../components/vendor/BookingServices'
import { isPast, refundShare, useRenterBookings } from '../../components/pass/bookingStatus'
import { CANCELLATION_TERMS, DEPOSIT_RELEASE_DAYS } from '../../config/business'
import { getSpace } from '../../data/spaces'
import { demoWait } from '../../lib/demo/bus'
import { useDemoStep } from '../../lib/demo/useDemoStep'
import { hostThreadId } from '../../lib/chat/rules'
import { confirmedBreakdown, type ConfirmedBooking } from '../../lib/journey'
import { useJourney } from '../../state/JourneyContext'
import { formatSAR } from '../../lib/pricing'
import { shortDate, endTimeOf } from '../../lib/checkout'
import { spring } from '../../lib/motion'

/**
 * /bookings/:ref: the access pass. Right after paying (location.state.justBooked) it opens
 * with the calm success header and the pass springs up. Share, Add to calendar (ics through the
 * share sheet), Directions (exact address 24 h before), Message host (opens the host thread in
 * Chat, CH-F), Receipt. People on this booking: host and vendors, with masked calls and messages. Below: change as a request to the host (BK-D) or cancel (both kept on this
 * device). A past booking shows its check-out and review; a cancelled one shows its refund and
 * Book again. An unknown ref goes to /bookings, which says it could not find it.
 */
export default function Pass() {
  const { ref } = useParams()
  const { find } = useRenterBookings()
  const booking = find(ref)
  const space = booking ? getSpace(booking.spaceId) : undefined
  if (!booking || !space) return <Navigate to="/bookings" replace state={{ missingRef: ref ?? null }} />
  return <PassScreen booking={booking} space={space} />
}

function PassScreen({ booking, space }: { booking: ConfirmedBooking; space: NonNullable<ReturnType<typeof getSpace>> }) {
  const location = useLocation()
  const navigate = useNavigate()
  const banner = useBanner()
  const reduced = useReduceMotion()
  const justBooked = Boolean((location.state as { justBooked?: boolean } | null)?.justBooked)
  const [scan, setScan] = useState(false)
  const [sheet, setSheet] = useState<'directions' | 'price' | 'change' | 'cancel' | 'review' | null>(null)
  const card = useRef<PassCardHandle>(null)
  const { isCancelled, cancel, reviews, review } = useRenterBookings()
  const changes = useChangeRequests()
  const change = changes.forRef(booking.reference)
  // CH-F: Message host opens the booking's host thread (it exists: syncBookings below).
  const hostThread = hostThreadId(booking)
  const messageHost = () => navigate(hostThread ? `/chat/${hostThread}` : '/chat')
  const { state } = useJourney()
  useEffect(() => {
    syncBookings([booking], state.vendor.orders)
  }, [booking, state.vendor.orders])
  const cancelled = isCancelled(booking.reference)
  const past = isPast(booking)
  usePageChrome({ title: cancelled ? 'Cancelled booking' : past ? 'Past booking' : 'Your pass', tabBar: scan ? false : undefined })
  const total = confirmedBreakdown(booking).total
  const share_ = refundShare(booking)
  const refund = Math.round(total * share_)
  const stars = reviews[booking.reference] ?? 0
  const [draftStars, setDraftStars] = useState(stars || 5)
  const closeScan = useCallback(() => setScan(false), [])

  const share = async () => {
    const res = await sharePass(booking, space)
    if (res === 'unavailable') banner.show({ title: 'Sharing is not available here', body: `Ref ${booking.reference}`, icon: 'bell' })
  }
  const addToCalendar = async () => {
    const res = await shareCalendar(booking, space)
    if (res !== 'unavailable') return
    // No share sheet (desktop browsers): save the .ics file instead.
    const ics = buildIcs(booking, space)
    if (ics) {
      const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
      const a = Object.assign(document.createElement('a'), { href: url, download: `masa7a-${booking.reference}.ics` })
      a.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
    banner.show({ title: 'Calendar event ready', body: `${space.name} · ${booking.date ?? ''} ${passTimes(booking).start ?? ''}`.trim(), icon: 'calendar' })
  }

  useDemoStep('pass.show', async ({ signal }) => {
    await demoWait(900, signal)
    card.current?.flip(true)
    await demoWait(2600, signal)
    card.current?.flip(false)
    await demoWait(700, signal)
  })

  return (
    <section className="pb-8">
      <NavBarAction>
        <IconButton label="Share pass" onClick={share}><ShareIcon /></IconButton>
      </NavBarAction>

      {justBooked && <SuccessScreen reference={booking.reference} />}

      {(cancelled || past) && (
        <div className={`mx-auto mt-3 flex max-w-[343px] items-center gap-3 rounded-card px-4 py-3 ${cancelled ? 'border border-line bg-white' : 'bg-mint-tint'}`} role="status">
          <span className={`grid size-9 shrink-0 place-items-center rounded-full ${cancelled ? 'bg-line text-ink' : 'bg-white text-accent'}`} aria-hidden="true">
            {cancelled ? <CrossIcon /> : <CheckIcon />}
          </span>
          <p className="min-w-0 text-[15px] leading-5">
            <span className="block font-semibold text-ink">{cancelled ? 'Booking cancelled' : 'Event completed'}</span>
            <span className="block text-slate">{cancelled ? 'The refund goes back to how you paid, in 5 to 10 working days.' : 'Thanks for booking with Masa7a.'}</span>
          </p>
        </div>
      )}

      <motion.div
        className={`px-4 pt-3 ${cancelled ? 'pointer-events-none opacity-45 grayscale' : ''}`}
        aria-hidden={cancelled || undefined}
        initial={justBooked && !reduced ? { y: 120, opacity: 0 } : false}
        animate={{ y: 0, opacity: cancelled ? 0.45 : 1 }}
        transition={{ ...spring.bouncy, delay: justBooked ? 0.55 : 0 }}
      >
        <PassCard ref={card} booking={booking} space={space} onScan={() => setScan(true)} used={past} />
      </motion.div>

      {!cancelled && !past && change && (
        <div className="mx-auto mt-3 max-w-[343px] rounded-card border border-line bg-white px-4 py-3" role="status">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusPill status="pending" label="Change requested" />
            <Button variant="link" onClick={() => changes.withdraw(booking.reference)}>
              Withdraw
            </Button>
          </div>
          <p className="mt-1 text-[14px] leading-5 text-slate">
            {/* "pending" maps to the shared ⏳ wait status; "requested" is the vendor-side "needs your answer". */}
            Asked for {shortDate(change.newDate)}, {change.newStart}–{endTimeOf(change.newStart, change.hours)}. Your booking stays as it is until the host answers.
          </p>
        </div>
      )}

      {!cancelled && !past && (
        <p className="mt-3 flex items-center justify-center gap-1.5 text-[14px] text-slate">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Saved in Bookings
        </p>
      )}

      {cancelled ? (
        <div className="mx-auto mt-5 max-w-[343px] px-4 min-[400px]:px-0">
          <Button variant="primary" block onClick={() => navigate(`/space/${space.id}`)}>Book again</Button>
        </div>
      ) : (
        <div className={`mx-auto mt-4 grid max-w-[343px] gap-2 px-4 min-[400px]:px-0 ${past ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {past ? (
            <Action onClick={() => navigate(`/space/${space.id}`)} icon={<RepeatIcon />}>Book again</Action>
          ) : (
            <>
              <Action onClick={addToCalendar} icon={<CalendarIcon />}>Add to calendar</Action>
              <Action onClick={() => setSheet('directions')} icon={<PinIcon />}>Directions</Action>
            </>
          )}
          <Action onClick={messageHost} icon={<ChatIcon />}>Message host</Action>
          <Action onClick={() => setSheet('price')} icon={<ReceiptIcon />}>Receipt</Action>
        </div>
      )}

      {!cancelled && <PeopleOnBooking booking={booking} />}

      {!cancelled && <BookingServices reference={booking.reference} />}

      {!cancelled && (
        <div className="mx-auto mt-6 max-w-[343px] px-4 min-[400px]:px-0">
          <h2 className="label">After your event</h2>
          <ul className="mt-2 divide-y divide-line rounded-card border border-line bg-white">
            <AfterRow title="Check-out photos" done={past} detail={past ? 'Sent. The deposit hold was released.' : `Opens when the event ends. The deposit hold is released within ${DEPOSIT_RELEASE_DAYS} days after.`} />
            {past ? (
              <li>
                <button type="button" onClick={() => setSheet('review')} className="focus-ring pressable flex w-full items-center gap-3 p-4 text-left">
                  <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-mint-tint text-accent"><StarIcon /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{stars ? `You rated it ${'★'.repeat(stars)}` : 'Rate your event'}</span>
                    <span className="block text-[14px] text-slate">{stars ? 'Tap to change your rating.' : 'How were the space and the host?'}</span>
                  </span>
                  <ChevronIcon />
                </button>
              </li>
            ) : (
              <AfterRow title="Review the space" done={false} detail="Opens the day after your event." />
            )}
          </ul>
        </div>
      )}

      {!cancelled && !past && (
        <div className="mx-auto mt-6 max-w-[343px] px-4 min-[400px]:px-0">
          <h2 className="label">Manage booking</h2>
          <div className="mt-2 divide-y divide-line rounded-card border border-line bg-white">
            <ManageRow onClick={() => setSheet('change')} title={change ? 'Change the request' : 'Change date or time'} detail={change ? 'Pick another slot; it replaces your request' : 'Pick another slot; the host confirms'} />
            <ManageRow onClick={() => setSheet('cancel')} title="Cancel booking" detail={share_ === 1 ? 'Full refund if you cancel today' : share_ === 0.5 ? '50% back if you cancel today' : 'No refund of the space fee now'} danger />
          </div>
          <p className="mt-3 text-[13px] text-slate">{CANCELLATION_TERMS.join(' · ')}.</p>
        </div>
      )}

      <AnimatePresence>{scan && <ScanMode booking={booking} space={space} onClose={closeScan} />}</AnimatePresence>

      <Sheet open={sheet === 'directions'} onClose={() => setSheet(null)} title="Directions">
        <div className="space-y-3 pb-3">
          <p className="font-display text-[20px] font-semibold">{space.district}, {space.city}</p>
          <p className="text-[16px]">The exact street, the gate and the parking spot appear here 24 hours before your booking.</p>
          <ul className="space-y-1 rounded-card bg-cloud p-4 text-[15px]">
            {space.parkingSpots > 0 && <li>• Parking on site · {space.parkingSpots} spots</li>}
            <li>• Arrive 15 minutes early; the host meets you at the gate</li>
            <li>• Show the pass at the gate</li>
          </ul>
          <p className="text-[13px] text-slate">Opening Maps is not open in the preview.</p>
        </div>
      </Sheet>
      <Sheet open={sheet === 'price'} onClose={() => setSheet(null)} title="Receipt">
        <div className="pb-3">
          <p className="mb-2 text-[15px] text-slate">Ref {booking.reference} · paid {new Date(booking.confirmedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
          <PriceLines breakdown={confirmedBreakdown(booking)} />
          <p className="mt-3 text-[13px] text-slate">Paid through a SAMA-licensed payment partner, with split payouts to the owner. Masa7a sends a receipt for its service fee.</p>
        </div>
      </Sheet>
      <ChangeRequestSheet
        open={sheet === 'change'}
        onClose={() => setSheet(null)}
        booking={booking}
        space={space}
        onSend={(c) => {
          changes.send(c)
          setSheet(null)
          banner.show({ title: 'Change requested', body: `${shortDate(c.newDate)}, ${c.newStart} · the host answers within a few hours`, icon: 'check' })
        }}
      />
      <Sheet open={sheet === 'cancel'} onClose={() => setSheet(null)} title="Cancel this booking?">
        <div className="space-y-4 pb-3">
          <p className="text-[16px]">{space.name} · {passDate(booking.date)} {passTimes(booking).start ?? ''}</p>
          <dl className="divide-y divide-line rounded-card border border-line bg-white px-4">
            <div className="flex justify-between py-3"><dt className="text-slate">You paid</dt><dd className="font-semibold tabular-nums">{formatSAR(total)}</dd></div>
            <div className="flex justify-between py-3"><dt className="text-slate">Refund</dt><dd className="font-semibold tabular-nums text-accent">{formatSAR(refund)}</dd></div>
            <div className="flex justify-between py-3"><dt className="text-slate">Deposit hold</dt><dd className="font-semibold">Released</dd></div>
          </dl>
          <p className="text-[14px] text-slate">{share_ === 1 ? CANCELLATION_TERMS[0] : share_ === 0.5 ? CANCELLATION_TERMS[1] : CANCELLATION_TERMS[2]}. The refund goes back to how you paid.</p>
          <Button
            variant="secondary"
            block
            haptic
            className="!border-[#C8343F] !text-[#C8343F] dark:!border-[#FF8A8A] dark:!text-[#FF8A8A]"
            onClick={() => {
              cancel(booking.reference)
              changes.withdraw(booking.reference)
              setSheet(null)
              banner.show({ title: 'Booking cancelled', body: `${formatSAR(refund)} refund on its way`, icon: 'check' })
            }}
          >
            Cancel booking
          </Button>
          <Button variant="ghost" block onClick={() => setSheet(null)}>Keep my booking</Button>
        </div>
      </Sheet>
      <Sheet open={sheet === 'review'} onClose={() => setSheet(null)} title="Rate your event">
        <div className="space-y-4 pb-3">
          <p className="text-[16px]">How were {space.name} and its host?</p>
          <div className="flex justify-center gap-1" role="radiogroup" aria-label="Stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <motion.button
                key={n}
                type="button"
                role="radio"
                aria-checked={draftStars === n}
                aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
                whileTap={{ scale: 0.85 }}
                transition={spring.snappy}
                onClick={() => setDraftStars(n)}
                className={`focus-ring grid size-12 place-items-center rounded-full text-[30px] leading-none ${n <= draftStars ? 'text-accent' : 'text-line'}`}
              >
                ★
              </motion.button>
            ))}
          </div>
          <Button
            variant="primary"
            block
            onClick={() => {
              review(booking.reference, draftStars)
              setSheet(null)
              banner.show({ title: 'Thanks for your rating', body: `${space.name} · ${'★'.repeat(draftStars)}`, icon: 'check' })
            }}
          >
            Send rating
          </Button>
        </div>
      </Sheet>
    </section>
  )
}

function ManageRow({ title, detail, onClick, danger = false }: { title: string; detail: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className="focus-ring pressable flex w-full items-center gap-3 px-4 py-3 text-left">
      <span className="min-w-0 flex-1">
        <span className={`block text-[17px] font-semibold ${danger ? 'text-[#C8343F] dark:text-[#FF8A8A]' : 'text-ink'}`}>{title}</span>
        <span className="block text-[14px] text-slate">{detail}</span>
      </span>
      <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" className="shrink-0 text-slate"><path d="M7.5 4.5L13 10l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  )
}

function Action({ children, icon, onClick }: { children: ReactNode; icon: ReactNode; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      transition={spring.snappy}
      className="focus-ring flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-card border border-line bg-white px-2 py-2.5 text-center text-[14px] font-semibold leading-5"
    >
      <span className="text-accent">{icon}</span>
      {children}
    </motion.button>
  )
}

function AfterRow({ title, detail, done }: { title: string; detail: string; done: boolean }) {
  return (
    <li className="flex items-start gap-3 p-4">
      <span aria-hidden="true" className={`grid size-8 shrink-0 place-items-center rounded-full ${done ? 'bg-mint-tint text-accent' : 'bg-cloud text-slate'}`}>
        {done ? <CheckIcon /> : <ClockIcon />}
      </span>
      <div>
        <span className="sr-only">{done ? 'Done: ' : 'Later: '}</span>
        <p className="font-semibold">{title}</p>
        <p className="text-[14px] text-slate">{detail}</p>
      </div>
    </li>
  )
}

const ic = { width: 20, height: 20, viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
function ShareIcon() { return <svg {...ic}><path d="M10 13V3M6.5 6.5L10 3l3.5 3.5M5 10v6.5h10V10" /></svg> }
function CalendarIcon() { return <svg {...ic}><rect x="3" y="4.5" width="14" height="12" rx="2.5" /><path d="M3 8.5h14M7 3v3M13 3v3" /></svg> }
function PinIcon() { return <svg {...ic}><path d="M10 17s5-4.6 5-8.5a5 5 0 10-10 0C5 12.4 10 17 10 17z" /><circle cx="10" cy="8.5" r="1.8" /></svg> }
function ChatIcon() { return <svg {...ic}><path d="M4 15.5V5.5a2 2 0 012-2h8a2 2 0 012 2v6a2 2 0 01-2 2H7z" /></svg> }
function RepeatIcon() { return <svg {...ic}><path d="M4 9a6 6 0 0110.5-4M16 11a6 6 0 01-10.5 4M14.5 2v3h-3M5.5 18v-3h3" /></svg> }
function CheckIcon() { return <svg {...ic}><path d="M5 10.5l3.2 3.2L15 7" /></svg> }
function ClockIcon() { return <svg {...ic}><circle cx="10" cy="10" r="7" /><path d="M10 6.5V10l2.5 1.5" /></svg> }
function StarIcon() { return <svg {...ic}><path d="M10 3l2.1 4.4 4.7.6-3.5 3.3.9 4.7L10 13.7 5.8 16l.9-4.7L3.2 8l4.7-.6z" /></svg> }
function ChevronIcon() { return <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" className="shrink-0 text-slate"><path d="M7.5 4.5L13 10l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg> }
function CrossIcon() { return <svg {...ic}><path d="M6 6l8 8M14 6l-8 8" /></svg> }
function ReceiptIcon() { return <svg {...ic}><path d="M5 2.5h10v15l-2-1.3-1.7 1.3-1.3-1.3-1.3 1.3L7 16.2 5 17.5z" /><path d="M8 7h4M8 10h4" /></svg> }
