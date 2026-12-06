import NumberFlow from '@number-flow/react'
import { useState } from 'react'
import { COMMISSION_RATE, MIN_RENTAL_HOURS, MIN_SUGGESTED_HOURLY, SPACE_TYPE_LABEL, type SpaceType } from '../../config/business'
import { BOOKED_SHARES, IDLE_SPACE_TYPES, idleEarnings, typicalHourly, type BookedShareId } from '../../lib/idleCalculator'
import { formatSAR } from '../../lib/pricing'
import { useReduceMotion } from '../shell/ReduceMotion'
import SegmentedControl from '../ui/SegmentedControl'
import Stepper from '../ui/Stepper'
import { chipClass } from './OwnerUi'

/**
 * Idle Hours calculator (Pello comparison port 1, 6 Dec 2026): the owner picks the kind of space,
 * its idle hours a week, a price an hour and how much of that time renters might book, and sees
 * the month's payout after Masa7a's commission. Numbers come from lib/idleCalculator.ts and
 * config/business.ts. Amounts exclude VAT, so there is no VAT line.
 */

const sar = { style: 'currency', currency: 'SAR', currencyDisplay: 'code', maximumFractionDigits: 0 } as const
const pct = (r: number) => `${Math.round(r * 100)}%`

/** The calculator's starting point: a café's quiet hours, at the usual café price. */
export const IDLE_DEFAULTS = { type: 'cafe' as SpaceType, hours: 20, share: 'some' as BookedShareId }

export default function IdleHoursCalculator({ onListSpace }: { onListSpace?: () => void }) {
  const reduced = useReduceMotion()
  const [type, setType] = useState<SpaceType>(IDLE_DEFAULTS.type)
  const [hours, setHours] = useState(IDLE_DEFAULTS.hours)
  const [price, setPrice] = useState(() => typicalHourly(IDLE_DEFAULTS.type))
  const [share, setShare] = useState<BookedShareId>(IDLE_DEFAULTS.share)
  const shareOf = BOOKED_SHARES.find((s) => s.id === share) ?? BOOKED_SHARES[0]
  const e = idleEarnings({ idleHoursPerWeek: hours, pricePerHour: price, bookedShare: shareOf.share })

  const pickType = (t: SpaceType) => {
    setType(t)
    setPrice(typicalHourly(t))
  }

  return (
    <div className="pb-2">
      <fieldset>
        <legend className="label mb-2 px-1">Your space</legend>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {IDLE_SPACE_TYPES.map((t) => (
            <button key={t} type="button" aria-pressed={t === type} onClick={() => pickType(t)} className={`${chipClass(t === type)} shrink-0`}>
              {SPACE_TYPE_LABEL[t]}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="card mt-4 divide-y divide-line">
        <div className="p-4">
          <Stepper showLabel label="Idle hours a week" value={hours} min={MIN_RENTAL_HOURS} max={84} step={5} format={(v) => `${v} h`} onChange={setHours} />
        </div>
        <div className="p-4">
          <Stepper showLabel label="Price an hour" value={price} min={MIN_SUGGESTED_HOURLY} max={2000} step={10} format={(v) => formatSAR(v)} onChange={setPrice} />
          <p className="mt-1 text-[13px] leading-[18px] text-slate">
            Starts at the usual price for a {SPACE_TYPE_LABEL[type].toLowerCase()} on Masa7a: {formatSAR(typicalHourly(type))}.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <span className="text-[17px] font-semibold leading-6 text-ink">Hours booked</span>
          <SegmentedControl
            label="How much of the idle time renters book"
            options={BOOKED_SHARES.map((s) => ({ value: s.id, label: `${s.label} · ${pct(s.share)}` }))}
            value={share}
            onChange={setShare}
          />
        </div>
      </div>

      <section className="card-dark mt-4 p-4" style={{ background: 'var(--sr-bg-mint-glow)' }} aria-label="Your month">
        <p className="label !text-paper/75">To you each month</p>
        <p className="font-display text-[40px] font-bold leading-[48px] tracking-[-0.02em] text-paper tabular-nums" aria-live="polite">
          <NumberFlow value={e.net} format={sar} locales="en-US" animated={!reduced} />
        </p>
        <p className="text-[15px] leading-5 text-paper/80 tabular-nums">
          {e.bookedHours} booked hours, about {e.bookings} booking{e.bookings === 1 ? '' : 's'} of {MIN_RENTAL_HOURS} hours
        </p>
        <ul className="mt-3 divide-y divide-paper/15 text-[15px] leading-5 tabular-nums">
          <li className="flex justify-between gap-4 py-2">
            <span className="text-paper/80">Renters pay for the space</span>
            <span className="text-paper">{formatSAR(e.gross)}</span>
          </li>
          <li className="flex justify-between gap-4 py-2">
            <span className="text-paper/80">Masa7a commission {pct(COMMISSION_RATE)}</span>
            <span className="text-paper">− {formatSAR(e.commission)}</span>
          </li>
          <li className="flex justify-between gap-4 py-2 font-semibold">
            <span className="text-paper">You get</span>
            <span className="text-mint">{formatSAR(e.net)}</span>
          </li>
        </ul>
      </section>
      <p className="mt-3 px-1 text-[13px] leading-[18px] text-slate">
        A guide, not a forecast: new spaces often start with a few bookings a month. Listing is free; you pay only the commission on a booking.
      </p>
      {onListSpace && (
        <button type="button" onClick={onListSpace} className="focus-ring mt-2 min-h-11 px-1 text-[17px] font-semibold text-accent">
          List a space
        </button>
      )}
    </div>
  )
}

/** The Today teaser: the default case worked out, so the number comes first. */
export function idleTeaser() {
  const e = idleEarnings({ idleHoursPerWeek: IDLE_DEFAULTS.hours, pricePerHour: typicalHourly(IDLE_DEFAULTS.type), bookedShare: BOOKED_SHARES[0].share })
  return { ...e, hours: IDLE_DEFAULTS.hours, label: SPACE_TYPE_LABEL[IDLE_DEFAULTS.type] }
}
