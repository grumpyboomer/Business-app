import { useMemo, useState } from 'react'
import { ADDON_HOURS_PER_DAY } from '../../config/business'
import type { Space } from '../../data/types'
import { addDays, dateStrip, endTimeOf, freeStartTimes, hoursPerDay, isDayBooked, localISODate, shortDate } from '../../lib/checkout'
import { bookingCatalogue, confirmedBreakdown, type ConfirmedBooking } from '../../lib/journey'
import { formatSAR, validateBooking } from '../../lib/pricing'
import SlotChips from '../booking/SlotChips'
import Stepper from '../ui/Stepper'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import { refundShare } from './bookingStatus'
import type { ChangeRequest } from './changeRequests'

const MAX_HOURS = 12

/**
 * Change date or time as a request to the host (BK-D, P1-1, Airbnb pattern R1 #1): a 14-day
 * strip, the free start times, the length, and the old and new totals before "Send to host".
 * The booking stays as it is until the host answers.
 */
export default function ChangeRequestSheet({
  open,
  onClose,
  booking,
  space,
  onSend,
}: {
  open: boolean
  onClose: () => void
  booking: ConfirmedBooking
  space: Space
  onSend: (c: ChangeRequest) => void
}) {
  const today = localISODate()
  const strip = useMemo(() => dateStrip(addDays(today, 1)), [today])
  const hourly = booking.unit === 'hour'
  const [date, setDate] = useState<string | null>(null)
  const [start, setStart] = useState<string | null>(null)
  const [hours, setHours] = useState(hourly ? booking.quantity : hoursPerDay(booking.unit, booking.quantity, ADDON_HOURS_PER_DAY))
  const free = date ? freeStartTimes(space.id, date, hours) : []
  const was = confirmedBreakdown(booking).total
  const next = useMemo(() => {
    if (!hourly || hours === booking.quantity) return was
    if (validateBooking(space, 'hour', hours)) return null
    // Hourly add-ons follow the new length; everything else stays as booked.
    const catalogue = bookingCatalogue(booking.spaceId)
    const items = booking.items.map((l) => (catalogue.find((i) => i.id === l.itemId)?.unit === 'hour' && l.qty === booking.quantity ? { ...l, qty: hours } : l))
    return confirmedBreakdown({ ...booking, quantity: hours, items }).total
  }, [hourly, hours, booking, space, was])
  const diff = next === null ? 0 : next - was
  const lateTier = refundShare(booking) < 1
  const ready = Boolean(date && start && next !== null)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Change date or time"
      detents={[0.92]}
      footer={
        <div className="space-y-2">
          <p className="text-[15px] leading-5 text-ink" aria-live="polite">
            Was <strong className="tabular-nums">{formatSAR(was)}</strong> · New <strong className="tabular-nums">{next === null ? '–' : formatSAR(next)}</strong>
            {diff !== 0 && <span className="tabular-nums"> ({diff > 0 ? '+' : '−'}{formatSAR(Math.abs(diff)).replace('SAR ', '')})</span>}
          </p>
          {diff < 0 && <p className="text-[13px] text-slate">{formatSAR(-diff)} back, refunded when the host accepts.</p>}
          <Button
            variant="primary"
            block
            haptic
            disabled={!ready}
            onClick={() => {
              if (!date || !start) return
              onSend({ ref: booking.reference, newDate: date, newStart: start, hours, requestedAt: new Date().toISOString() })
            }}
          >
            {ready ? 'Send to host' : !date ? 'Pick a new date' : 'Pick a start time'}
          </Button>
        </div>
      }
    >
      <div className="space-y-6 pb-4">
        <p className="text-[15px] text-slate">
          Now: {booking.date ? shortDate(booking.date) : 'date to be set'}{booking.startTime ? `, ${booking.startTime}–${endTimeOf(booking.startTime, hoursPerDay(booking.unit, booking.quantity, ADDON_HOURS_PER_DAY))}` : ''}. Your booking stays as it is until the host answers.
        </p>
        <section aria-labelledby="change-date">
          <h3 id="change-date" className="label">New date</h3>
          <div className="-mx-5 mt-3 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" role="group" aria-label="New date">
            {strip.map((d) => {
              const booked = isDayBooked(space.id, d)
              const on = d === date
              const dt = new Date(`${d}T00:00:00`)
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  disabled={booked}
                  aria-label={`${shortDate(d)}${booked ? ', fully booked' : ''}${d === booking.date ? ', your date now' : ''}`}
                  onClick={() => {
                    setDate(d)
                    setStart(null)
                  }}
                  className={`focus-ring pressable flex min-h-[68px] w-[56px] shrink-0 snap-start flex-col items-center justify-center rounded-2xl border leading-tight disabled:cursor-not-allowed disabled:opacity-40 ${
                    on ? 'border-transparent bg-deep text-paper dark:bg-mint dark:text-deep' : d === booking.date ? 'border-accent bg-white text-ink' : 'border-line bg-white text-ink'
                  }`}
                >
                  <span className="text-[12px] font-semibold uppercase">{dt.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
                  <span className="font-display text-[20px] font-semibold tabular-nums">{dt.getDate()}</span>
                  <span className="text-[11px]">{dt.toLocaleDateString('en-GB', { month: 'short' })}</span>
                </button>
              )
            })}
          </div>
        </section>
        {hourly && (
          <section aria-labelledby="change-length" className="flex items-center justify-between gap-3">
            <h3 id="change-length" className="label">How long</h3>
            <Stepper
              label="Hours"
              value={hours}
              min={space.minHours}
              max={MAX_HOURS}
              onChange={(n) => { setHours(n); setStart(null) }}
              format={(v) => `${v} ${v === 1 ? 'hour' : 'hours'}`}
              className="[&_[role=spinbutton]]:min-w-[6.5rem]"
            />
          </section>
        )}
        <section aria-labelledby="change-time">
          <h3 id="change-time" className="label">New start time</h3>
          <div className="mt-3">
            {!date ? (
              <p className="rounded-chip bg-cloud px-4 py-3 text-[15px] text-slate">Pick a date to see the free times.</p>
            ) : free.length === 0 ? (
              <p className="rounded-chip bg-cloud px-4 py-3 text-[15px] text-slate">No free times on {shortDate(date)}. Try another date.</p>
            ) : (
              <SlotChips times={free} value={start} onChange={setStart} endLabel={(t) => `→ ${endTimeOf(t, hours)}`} />
            )}
          </div>
        </section>
        {lateTier && <p className="text-[14px] text-slate">Your event is less than 7 days away: the refund tier that applies today stays the same after a change.</p>}
      </div>
    </Sheet>
  )
}
