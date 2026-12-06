import NumberFlow from '@number-flow/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AiTag from '../../components/ai/AiTag'
import WhySheet, { type WhyRow } from '../../components/ai/WhySheet'
import OwnerSteps from '../../components/OwnerSteps'
import ListingGate from '../../components/owner/ListingGate'
import DemandCurve from '../../components/owner/DemandCurve'
import { BottomBar, OwnerPage, StepButton } from '../../components/owner/OwnerUi'
import { usePageChrome } from '../../components/shell/PageChrome'
import { useReduceMotion } from '../../components/shell/ReduceMotion'
import Button from '../../components/ui/Button'
import SegmentedControl from '../../components/ui/SegmentedControl'
import Stepper from '../../components/ui/Stepper'
import { COMMISSION_RATE, OWNER_MIN_HOURS, PEAK_UPLIFT, SPACE_TYPE_LABEL } from '../../config/business'
import { DEMAND_BY_HOUR } from '../../data/owner'
import { NEW_SPACE_AUTOFILL } from '../../data/ownerDemo'
import { demoWait, interruptAutopilot } from '../../lib/demo/bus'
import { useDemoStep } from '../../lib/demo/useDemoStep'
import type { OwnerListing } from '../../lib/journey'
import { bookedHoursAt, clampToCurve, demandBand, monthlyPayoutAt, roundTo, suggestPrice } from '../../lib/priceSuggestion'
import { formatSAR } from '../../lib/pricing'
import { useJourney } from '../../state/JourneyContext'
import Sparkle from '../../components/ai/Sparkle'

/**
 * Owner step 2 (iPhone): the AI price on a draggable demand curve (DECISION-BRIEF §3). The same
 * editor (PriceEditor) changes the price of a space that is already listed (/owner/spaces/:id/price).
 * The suggestion comes from lib/priceSuggestion.ts (rule-based, every factor a TEST value). The
 * owner drags along the curve or taps − / +; "Why this price" opens the shared WhySheet.
 */

const MAX_HOURLY_FACTOR = 12
/** A month in each season, to show the curve for the other season too. */
const SEASON_MONTH = { busy: 12, quiet: 7 } as const
const sar = { style: 'currency', currency: 'SAR', currencyDisplay: 'code', maximumFractionDigits: 0 } as const

export default function PriceSuggestion() {
  const { state, dispatch } = useJourney()
  const navigate = useNavigate()
  usePageChrome({ tabBar: false, footer: false })
  const listing = state.listing

  // The autopilot can reach this screen before an owner has listed anything: autofill one.
  useDemoStep('owner.price.drag', async ({ signal }) => {
    if (!state.listing) {
      dispatch({ type: 'setListing', listing: NEW_SPACE_AUTOFILL })
      await demoWait(700, signal)
    }
    for (let k = 0; k < 20 && !priceDemo.run; k++) await demoWait(100, signal)
    await priceDemo.run?.(signal)
  })

  if (!listing) return <ListingGate step="price" lead="We suggest a price from its type, city and size." />
  return (
    <PriceEditor
      key={`${listing.type}-${listing.city}-${listing.sizeSqm}`}
      listing={listing}
      mode="flow"
      onAccept={(pricePerHour, pricePerDay) => {
        dispatch({ type: 'setOwnerPrice', pricePerHour, pricePerDay })
        navigate('/owner/availability')
      }}
    />
  )
}

/** What the price editor needs to know about a space. */
export type PricedSpace = Pick<OwnerListing, 'name' | 'type' | 'city' | 'district' | 'sizeSqm' | 'pricePerHour' | 'pricePerDay'>

/** Lets the demo step drive the mounted price screen (one price screen at a time). */
const priceDemo: { run: ((signal: AbortSignal) => Promise<void>) | null } = { run: null }

/**
 * The AI price on the demand curve, the day rate and "Why this price". `flow` is step 2 of listing
 * a space; `edit` changes the price of a space that is already listed.
 */
export function PriceEditor({ listing, mode, onAccept }: { listing: PricedSpace; mode: 'flow' | 'edit'; onAccept: (pricePerHour: number, pricePerDay: number) => void }) {
  const { dispatch } = useJourney()
  const reduced = useReduceMotion()
  const thisMonth = new Date().getMonth() + 1
  const { type, city, sizeSqm } = listing
  const now = useMemo(() => suggestPrice({ type, city, sizeSqm }, thisMonth), [type, city, sizeSqm, thisMonth])
  const [season, setSeason] = useState<'busy' | 'quiet'>(now.season)
  const shownSuggestion = useMemo(
    () => (season === now.season ? now : suggestPrice({ type, city, sizeSqm }, SEASON_MONTH[season])),
    [season, now, type, city, sizeSqm],
  )
  const suggested = shownSuggestion.hourly

  const [hourly, setHourlyRaw] = useState(() => clampToCurve(listing.pricePerHour ?? now.hourly, now.hourly))
  const [daily, setDaily] = useState(listing.pricePerDay ?? now.daily)
  const [dailyTouched, setDailyTouched] = useState(listing.pricePerDay !== null)
  const [whyOpen, setWhyOpen] = useState(false)

  /** Moving the hourly price moves the day rate with it until the owner sets the day rate. */
  const setHourly = (p: number) => {
    const next = clampToCurve(p, suggested)
    setHourlyRaw(next)
    if (!dailyTouched) setDaily(roundTo(next * (now.daily / now.hourly), 100))
  }

  const demoRun = useRef<(signal: AbortSignal) => Promise<void>>(async () => {})
  useEffect(() => {
    if (mode !== 'flow') return
    const run = (signal: AbortSignal) => demoRun.current(signal)
    priceDemo.run = run
    return () => {
      if (priceDemo.run === run) priceDemo.run = null
    }
  }, [mode])
  demoRun.current = async (signal) => {
    const path = [1.08, 1.18, 1.3, 1.38, 1.3, 1.15, 1, 0.9, 0.82, 0.9, 1]
    for (const f of path) {
      if (signal.aborted) return
      setHourly(suggested * f)
      await demoWait(f === 1.38 || f === 0.82 ? 650 : 260, signal)
    }
    await demoWait(500, signal)
    setWhyOpen(true)
    await demoWait(2200, signal)
    setWhyOpen(false)
    await demoWait(500, signal)
    dispatch({ type: 'setOwnerPrice', pricePerHour: clampToCurve(suggested, suggested), pricePerDay: roundTo(suggested * (now.daily / now.hourly), 100) })
  }

  const name = listing.name || `Your ${SPACE_TYPE_LABEL[listing.type].toLowerCase()}`
  const atSuggestion = hourly === suggested
  const payout = monthlyPayoutAt(hourly, suggested, season, COMMISSION_RATE)
  // The payout is a model (booked hours on the demand curve), not a forecast: say the hours (WP-6).
  const modelHours = Math.round(bookedHoursAt(hourly, suggested, season))
  const peak = roundTo(hourly * (1 + PEAK_UPLIFT), 10)
  const diff = Math.round(((hourly - suggested) / suggested) * 100)
  const problem =
    !(daily > 0)
      ? 'Set a day rate.'
      : daily <= hourly * OWNER_MIN_HOURS
        ? `A day should cost more than the ${OWNER_MIN_HOURS}-hour minimum (${formatSAR(hourly * OWNER_MIN_HOURS)}).`
        : daily >= hourly * MAX_HOURLY_FACTOR
          ? `A day should cost less than ${MAX_HOURLY_FACTOR} hours (${formatSAR(hourly * MAX_HOURLY_FACTOR)}).`
          : null

  const whyRows: WhyRow[] = [
    ...shownSuggestion.reasons.map((r) => {
      const [label, ...rest] = r.split(': ')
      return { label, detail: rest.join(': '), met: true }
    }),
    {
      label: atSuggestion ? 'Your price matches the suggestion' : `Your price is ${Math.abs(diff)}% ${diff > 0 ? 'above' : 'below'} the suggestion`,
      met: Math.abs(diff) <= 10,
      detail:
        demandBand(hourly, suggested) === 'low'
          ? 'Above the curve’s peak: expect fewer bookings.'
          : demandBand(hourly, suggested) === 'high'
            ? 'Below the peak: books fast, but each booking pays less.'
            : 'Close to where your monthly payout peaks.',
    },
  ]

  const accept = () => {
    if (problem) return
    onAccept(hourly, daily)
  }

  return (
    <>
      <OwnerPage>
        {mode === 'flow' && <OwnerSteps step={2} />}
        <p className="mt-3 px-4 text-[15px] leading-5 text-slate">
          {name} · {SPACE_TYPE_LABEL[listing.type]} · {listing.sizeSqm} m² · {listing.district ? `${listing.district}, ` : ''}
          {listing.city}
        </p>

        {/* Headline price: the digit roll follows the scrub */}
        <section className="mt-4 px-4" aria-label="Your hourly price">
          <div className="flex items-center justify-between gap-3">
            <AiTag>
              <span className="label">{atSuggestion ? 'Suggested per hour' : 'Your price per hour'}</span>
            </AiTag>
          </div>
          <div className="mt-1 flex items-end justify-between gap-2">
            <p className="font-display text-[48px] font-bold leading-[56px] tracking-[-0.02em] text-ink tabular-nums">
              <NumberFlow value={hourly} format={sar} locales="en-US" animated={!reduced} />
            </p>
            <div className="flex gap-2 pb-1.5">
              <StepButton haptic label="Price 10 less" onClick={() => { interruptAutopilot(); setHourly(hourly - 10) }}>−</StepButton>
              <StepButton haptic label="Price 10 more" onClick={() => { interruptAutopilot(); setHourly(hourly + 10) }}>+</StepButton>
            </div>
          </div>
          <p className="text-[15px] leading-5 text-slate" aria-live="polite">
            If booked about <span className="tabular-nums">{modelHours} h</span> a month: ≈{' '}
            <NumberFlow value={payout} format={sar} locales="en-US" animated={!reduced} className="font-semibold text-ink" /> to you, after the {Math.round(COMMISSION_RATE * 100)}%
            commission.
          </p>
        </section>

        <section className="card mx-4 mt-4 p-3 pt-4" aria-label="Demand curve">
          <DemandCurve
            suggested={suggested}
            season={season}
            price={hourly}
            onChange={setHourly}
            commissionRate={COMMISSION_RATE}
            onScrubStart={interruptAutopilot}
          />
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="label">Season</span>
            <SegmentedControl
              label="Season"
              value={season}
              onChange={setSeason}
              options={[
                { value: 'busy', label: 'Busy' },
                { value: 'quiet', label: 'Summer' },
              ]}
            />
          </div>
        </section>

        <div className="mt-3 flex items-center justify-between gap-3 px-4">
          {atSuggestion ? (
            <p className="text-[13px] leading-[18px] text-slate">Drag along the curve, or use − and +. A guide, not a forecast.</p>
          ) : (
            <Button variant="ghost" className="-ml-3 text-[15px] font-semibold" onClick={() => setHourly(suggested)}>
              Use suggested · {formatSAR(suggested)}
            </Button>
          )}
          <Button variant="secondary" className="shrink-0 px-4 text-[15px]" onClick={() => setWhyOpen(true)}>
            Why this price
          </Button>
        </div>

        {/* When renters book: demand by start hour */}
        <section className="mt-6 px-4" aria-label="When renters book">
          <div className="flex items-center justify-between gap-2">
            <h2 className="label">When renters book</h2>
          </div>
          <div className="card mt-2 p-4">
            <div className="flex h-16 items-end gap-[3px]" aria-hidden="true">
              {DEMAND_BY_HOUR.map(({ hour, level }) => (
                <span
                  key={hour}
                  className={`flex-1 origin-bottom rounded-t-[3px] ${hour >= 18 && hour <= 21 ? 'bg-accent' : 'bg-ink/15'}`}
                  style={{ height: `${Math.round(level * 100)}%` }}
                />
              ))}
            </div>
            <div className="mt-1 flex justify-between text-[12px] text-slate tabular-nums" aria-hidden="true">
              <span>08:00</span>
              <span>16:00</span>
              <span>23:00</span>
            </div>
            <p className="mt-3 text-[15px] leading-5 text-ink">
              Thursday to Saturday evenings book fastest: <strong className="tabular-nums">{formatSAR(peak)}</strong> an hour then (+{Math.round(PEAK_UPLIFT * 100)}%).
            </p>
          </div>
        </section>

        {/* Day rate */}
        <section className="mt-6 px-4" aria-label="Day rate">
          <h2 className="label">Full day</h2>
          <div className="card mt-2 p-4">
            <Stepper
              showLabel
              label="Day rate"
              value={daily}
              min={100}
              step={100}
              format={(v) => formatSAR(v)}
              onChange={(v) => { setDailyTouched(true); setDaily(v) }}
            />
            <p className="mt-1 text-[13px] leading-[18px] text-slate">About {Math.round(daily / hourly)} hours at your hourly price</p>
          </div>
          {problem && (
            <p className="mt-2 text-[15px] font-semibold text-ink" role="alert">
              {problem}
            </p>
          )}
          <p className="mt-2 px-1 text-[13px] leading-[18px] text-slate">
            Minimum booking {OWNER_MIN_HOURS} hours, set-up included. {mode === 'flow' ? 'The Masa7a team reviews every price with you before the space goes live.' : 'New prices apply to new requests; confirmed bookings keep their price.'}
          </p>
        </section>
      </OwnerPage>

      <BottomBar note={<><Sparkle /> price suggestion from similar spaces nearby, not a valuation.</>}>
        <Button variant="primary" block disabled={Boolean(problem)} onClick={accept}>
          {mode === 'edit' ? 'Save price' : atSuggestion ? 'Use this price' : 'Use my price'} · {formatSAR(hourly)}/hour
        </Button>
      </BottomBar>

      <WhySheet
        open={whyOpen}
        onClose={() => setWhyOpen(false)}
        title="Why this price"
        summary={`${formatSAR(suggested)} an hour for ${listing.sizeSqm} m² in ${listing.city}, ${season === 'busy' ? 'busy season' : 'summer'}.`}
        rows={whyRows}
        note="Worked out from similar spaces, the season and when renters book. It can be wrong; the Masa7a team reviews every price with you."
      />
    </>
  )
}
