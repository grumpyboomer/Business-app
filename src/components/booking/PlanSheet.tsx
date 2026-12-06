import { WheelPicker, WheelPickerWrapper, type WheelPickerOption } from '@ncdai/react-wheel-picker'
import '@ncdai/react-wheel-picker/style.css'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState, type MutableRefObject } from 'react'
import { GEA_PERMIT_WORKING_DAYS, PERSONAL_MAX_GUESTS, PERSONAL_MIN_LEAD_HOURS, type RenterTrack } from '../../config/business'
import { OCCASIONS, QUESTIONS, type ChoiceGroupId, type OccasionId, type QuestionId } from '../../config/occasions'
import type { Space } from '../../data/types'
import {
  JUST_TAKEN_SLOT,
  addDays,
  dateStrip,
  endTimeOf,
  freeStartTimes,
  isDayBooked,
  isDayClosed,
  nearbyTimes,
  shortDate,
  toMinutes,
} from '../../lib/checkout'
import { bookableHoursOf, fitsBookableHours, hoursInSentence, windowLabel } from '../../lib/hours'
import { isLicensed } from '../../lib/licences'
import { PERMIT_DISCLAIMER, likelyPermitSteps } from '../../lib/permits'
import { occasionAllowed, resolveOptions, switchOccasion } from '../../lib/options'
import { dayRateIsCheaper, formatSAR } from '../../lib/pricing'
import { DEMO_VENDOR_ID } from '../../data/vendors'
import { useBanner } from '../shell/Banner'
import { useReduceMotion } from '../shell/ReduceMotion'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import SegmentedControl from '../ui/SegmentedControl'
import Switch from '../ui/Switch'
import Money from './Money'
import { AddOnList, ChecksList, ChoiceGroups, FieldError, FitWarnings, OccasionPicker, OccasionQuestions, groupSectionId } from './OccasionPlan'
import SlotChips from './SlotChips'
import Stepper from '../ui/Stepper'
import { useBookingDraft } from './useBookingDraft'

const MAX_HOURS = 12
const MAX_DAYS = 7
const GUEST_CHIPS = [40, 80, 150, 180] as const
const CREW_CHIPS = [4, 8, 12, 20] as const

export interface PlanSheetControls {
  /** Press Continue (autopilot). Returns true when the plan was accepted. */
  submit: () => boolean
}

/**
 * Sheet A · Plan (DECISION-BRIEF §4, E §7): 14-day date strip, free start-time chips with a
 * wheel picker on long-press, length, guests and track, public/ticketed questions with permit
 * guidance, add-ons, and a pinned live total. Writes straight into the journey draft.
 * 4 Dec 2026: the occasion chips at the top shape the questions, "pick N" groups and the services
 * offered (spec 04 §5a, AC1–AC12); vendor set-up is checked against the owner's access window (AC21).
 */
export default function PlanSheet({
  open,
  onClose,
  space,
  onDone,
  doneLabel = 'Continue',
  controls,
}: {
  open: boolean
  onClose: () => void
  space: Space
  /** Called when the plan is complete and Continue is pressed. */
  onDone: () => void
  doneLabel?: string
  controls?: MutableRefObject<PlanSheetControls | null>
}) {
  const { draft, update, derived, state } = useBookingDraft(space, { ensure: open })
  // Vendor V1: while the demo vendor is paused, its items and picks are not offered.
  const pausedVendorIds = state.vendor.paused ? [DEMO_VENDOR_ID] : []
  const [takenNow, setTakenNow] = useState<string[]>([])
  const [justTaken, setJustTaken] = useState<string | null>(null)
  const [wheelFrom, setWheelFrom] = useState<string | null | undefined>(undefined)
  /** The section Continue found missing on the last press, shown inline there until it is fixed. */
  const [error, setError] = useState<Missing | null>(null)
  const banner = useBanner()
  const reduceMotion = useReduceMotion()

  const strip = useMemo(() => (derived ? dateStrip(addDays(derived.today, 1)) : []), [derived?.today]) // eslint-disable-line react-hooks/exhaustive-deps
  const free = useMemo(
    () => (draft?.date && derived ? freeStartTimes(space.id, draft.date, derived.hours, takenNow) : []),
    [space.id, draft?.date, derived, takenNow],
  )

  // A chosen time that no longer fits (longer booking, booked day) is cleared, never kept silently.
  useEffect(() => {
    if (!draft?.startTime || !derived || !draft.date) return
    // Outside the space's bookable hours that day (which also ends by 23:00, no overnight stays).
    if (!fitsBookableHours(space, draft.date, draft.startTime, derived.hours) || isDayBooked(space.id, draft.date) || takenNow.includes(draft.startTime)) {
      update({ startTime: null })
    }
  }, [draft?.startTime, draft?.date, derived?.hours, takenNow]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!draft || !derived) {
    return <Sheet open={open} onClose={onClose} title="Plan your booking"><p className="py-8 text-slate">Loading…</p></Sheet>
  }

  const { unit, quantity } = draft
  const occasion = draft.occasion ? OCCASIONS[draft.occasion] : null
  const options = derived.options
  const crew = Boolean(occasion?.crew)
  const min = unit === 'hour' ? space.minHours : 1
  const max = unit === 'hour' ? MAX_HOURS : MAX_DAYS
  const endLabel = (t: string) => `→ ${endTimeOf(t, derived.hours)}`
  const hoursText = hoursInSentence(bookableHoursOf(space))
  const closed = Boolean(draft.date && isDayClosed(space.id, draft.date))
  const dayCheaper = unit === 'hour' && dayRateIsCheaper(space, quantity)

  const pickDate = (d: string) => {
    setError(null)
    setJustTaken(null)
    update({ date: d })
  }
  const pickTime = (t: string) => {
    setError(null)
    setJustTaken(null)
    update({ startTime: t })
  }

  const pickOccasion = (id: OccasionId) => {
    if (id === draft.occasion) return
    setError(null)
    const next = resolveOptions({ space, occasion: id, date: draft.date, today: derived.today, rules: derived.rules, catalogue: derived.catalogue })
    const kept = switchOccasion({ answers: draft.answers, choices: draft.choices, items: draft.items }, next, space)
    const def = OCCASIONS[id]
    update({
      occasion: id,
      answers: kept.answers,
      choices: kept.choices,
      items: kept.items,
      guests: draft.guests ?? Math.min(space.capacity, Math.round((def.guestRange[0] + def.guestRange[1]) / 2)),
    })
    if (kept.removed > 0) {
      banner.show({ title: `${kept.removed} ${kept.removed === 1 ? 'service' : 'services'} removed`, body: `Not for a ${def.short}. Date, time and guests stay.`, icon: 'bell', duration: 4000 })
    }
  }

  const answer = (id: QuestionId, v: string | number | boolean | undefined) => {
    const answers = { ...draft.answers }
    if (v === undefined || v === '') delete answers[id]
    else answers[id] = v
    const patch: Parameters<typeof update>[0] = { answers }
    // Pieces to shoot sets the length (spec 04 §5a: "Pieces to shoot → length").
    const sets = QUESTIONS[id].setsHours
    if (sets && typeof v === 'number') {
      const hours = sets.find((s) => v <= s.upTo)?.hours ?? sets[sets.length - 1].hours
      patch.unit = 'hour'
      patch.quantity = Math.max(space.minHours, Math.min(MAX_HOURS, hours))
    }
    update(patch)
  }

  /**
   * The first thing still missing, in the order the renter meets it (BK-A, P0-1): occasion, date,
   * start time, length, guests, permit or private lead time, a required choice, a required question.
   * The footer hint and the inline message use these same words.
   */
  const missing = (): Missing | null => {
    if (!isLicensed(space)) return { section: 'plan-occasion', message: 'This space is not bookable yet: its licences are still being checked.' }
    if (!draft.occasion) return { section: 'plan-occasion', message: 'Pick an occasion' }
    if (!draft.date) return { section: 'plan-date', message: 'Pick a date' }
    if (!draft.startTime) return { section: 'plan-time', message: 'Pick a start time' }
    if (derived.problem) return { section: 'plan-length', message: derived.problem.message }
    if (derived.overCapacity) return { section: 'plan-guests', message: `${space.name} holds up to ${space.capacity} guests` }
    if (derived.tooSoonPermitDate) return { section: 'plan-date', message: `Too soon for a GEA permit. Pick ${shortDate(derived.earliest)} or later` }
    if (derived.tooSoonPrivateDate) return { section: 'plan-date', message: `Bookings open from ${PERSONAL_MIN_LEAD_HOURS} hours ahead. Pick a later date` }
    if (derived.incomplete && derived.incompleteGroup) return { section: groupSectionId(derived.incompleteGroup), message: derived.incomplete, groupId: derived.incompleteGroup }
    const q = options?.questions.find((x) => x.required && draft.answers[x.id] === undefined)
    if (q) return { section: 'plan-questions', message: `Answer: ${q.label}` }
    return null
  }
  const now = missing()
  // The inline message stays on the section it flagged until that item is filled in.
  const shown = error && now && now.section === error.section ? now : null
  const errorAt = (section: string) => (shown?.section === section ? shown.message : null)

  const submit = (): boolean => {
    const m = missing()
    if (m) {
      setError(m)
      // Scroll the missing section under the sheet header and move focus to its heading (WCAG 3.3.1, 2.4.3).
      requestAnimationFrame(() => {
        const head = document.getElementById(m.section)
        const target = head?.closest('section') ?? head
        if (!head || !target) return
        // Scroll only the sheet's own scroller (scrollIntoView would also move the sheet and the page behind it).
        const scroller = scrollParent(target)
        if (scroller) {
          const top = scroller.scrollTop + target.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 12
          scroller.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' })
        }
        head.focus({ preventScroll: true })
      })
      return false
    }
    // Edge state: the demo's "just taken" slot was booked a moment ago by someone else.
    if (draft.startTime === JUST_TAKEN_SLOT && !takenNow.includes(JUST_TAKEN_SLOT)) {
      setTakenNow((t) => [...t, JUST_TAKEN_SLOT])
      setJustTaken(JUST_TAKEN_SLOT)
      return false
    }
    update({ isPublic: Boolean(draft.isPublic), isTicketed: Boolean(draft.isTicketed), guests: derived.guests })
    setError(null)
    onDone()
    return true
  }
  if (controls) controls.current = { submit }

  const nearby = justTaken ? nearbyTimes(free, justTaken) : []

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Plan your booking"
      detents={[0.92]}
      footer={
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="label !text-[11px]">{derived.request ? 'So far, incl. service fee' : 'Total incl. service fee'}</p>
            <p className="font-display text-[22px] font-semibold leading-7 text-ink">
              {derived.breakdown ? <Money value={derived.breakdown.total} /> : '–'}
            </p>
            {now && <p className="truncate text-[13px] font-semibold text-slate" aria-live="polite">{now.message}</p>}
          </div>
          {/* Continue stays enabled and validates on press (GOV.UK, NN/g 2025; R2 rule 1). */}
          <Button variant="primary" haptic onClick={submit} className="h-[52px] shrink-0 px-7 text-[17px]">
            {derived.request && doneLabel === 'Continue' ? 'Send request' : doneLabel}
          </Button>
        </div>
      }
    >
      <div className="space-y-7 pb-4">
        {/* Occasion (AC1, AC2) */}
        <OccasionPicker value={draft.occasion} allowed={(id) => occasionAllowed(space, derived.rules, id)} onChange={pickOccasion} error={errorAt('plan-occasion')} />
        {occasion && <p className="-mt-4 text-[13px] text-slate">{occasion.blurb}</p>}

        {/* Date */}
        <section aria-labelledby="plan-date" className="scroll-mt-3">
          <div className="flex items-baseline justify-between">
            <h3 id="plan-date" tabIndex={-1} aria-describedby={errorAt('plan-date') ? 'plan-date-error' : undefined} className="label outline-none">Date</h3>
            {draft.date && <span className="text-[15px] font-semibold text-ink">{shortDate(draft.date)}</span>}
          </div>
          <FieldError id="plan-date-error" message={errorAt('plan-date')} />
          <div className="-mx-5 mt-3 flex snap-x scroll-px-5 gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain px-5 pb-1 [scrollbar-width:none]" role="group" aria-label="Date">
            {strip.map((d) => {
              const booked = isDayBooked(space.id, d)
              const shut = isDayClosed(space.id, d)
              const blocked = d < derived.earliest
              const on = d === draft.date
              const dt = new Date(`${d}T00:00:00`)
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  disabled={booked || blocked || shut}
                  aria-label={`${shortDate(d)}${shut ? ', not bookable that day' : booked ? ', fully booked' : blocked ? ', too soon for a permit' : ''}`}
                  onClick={() => pickDate(d)}
                  className={`focus-ring pressable flex min-h-[68px] w-[56px] shrink-0 snap-start flex-col items-center justify-center rounded-2xl border leading-tight disabled:cursor-not-allowed ${
                    on ? 'border-transparent bg-deep text-paper dark:bg-mint dark:text-deep' : 'border-line bg-white text-ink disabled:opacity-40'
                  }`}
                >
                  <span className="text-[12px] font-semibold uppercase">{dt.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
                  <span className={`font-display text-[20px] font-semibold tabular-nums ${booked && !on ? 'line-through' : ''}`}>{dt.getDate()}</span>
                  <span className="text-[11px]">{dt.toLocaleDateString('en-GB', { month: 'short' })}</span>
                </button>
              )
            })}
            <label className="focus-within:outline-focus relative flex min-h-[68px] w-[76px] shrink-0 snap-start cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate/60 text-center text-[13px] font-semibold leading-tight text-slate focus-within:outline-2">
              More dates
              <input
                type="date"
                aria-label="More dates"
                min={derived.earliest}
                value={draft.date ?? ''}
                onChange={(e) => e.target.value && pickDate(e.target.value)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
          </div>
          <p className="mt-2 text-[13px] text-slate">Bookable {hoursText}. No overnight stays.</p>
        </section>

        {/* Start time */}
        <section aria-labelledby="plan-time" className="scroll-mt-3">
          <div className="flex items-baseline justify-between">
            <h3 id="plan-time" tabIndex={-1} aria-describedby={errorAt('plan-time') ? 'plan-time-error' : undefined} className="label outline-none">Start time</h3>
            {draft.startTime && derived.endTime && <span className="text-[15px] font-semibold tabular-nums text-ink">{draft.startTime}–{derived.endTime}</span>}
          </div>
          <FieldError id="plan-time-error" message={errorAt('plan-time')} />
          <div className="mt-3">
            {!draft.date ? (
              <p className="rounded-chip bg-cloud px-4 py-3 text-[15px] text-slate">Choose a date to see the free times.</p>
            ) : closed ? (
              <p className="rounded-chip bg-cloud px-4 py-3 text-[15px] text-slate">Not bookable on {shortDate(draft.date)}. Bookable {hoursText}.</p>
            ) : isDayBooked(space.id, draft.date) ? (
              <p className="rounded-chip bg-cloud px-4 py-3 text-[15px] text-slate">Fully booked on {shortDate(draft.date)}. Try another date.</p>
            ) : (
              <>
                {free.length === 0 && derived.window && (
                  <p className="mb-3 rounded-chip bg-cloud px-4 py-3 text-[15px] text-slate">
                    No free start fits {derived.hours} hours between {derived.window.from} and {derived.window.to}. Try fewer hours or another date.
                  </p>
                )}
                <SlotChips times={free} value={draft.startTime} onChange={pickTime} onCustom={(t) => setWheelFrom(t)} endLabel={endLabel} />
              </>
            )}
          </div>
          {draft.date && derived.window && !isDayBooked(space.id, draft.date) && (
            <p className="mt-2 text-[13px] text-slate">Only free times between {derived.window.from} and {derived.window.to} are shown. Long-press a time to pick another start.</p>
          )}
          <AnimatePresence initial={false}>
            {justTaken && (
              <motion.div
                role="status"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-3 rounded-chip border border-line bg-cloud px-4 py-3"
              >
                <p className="font-semibold">{justTaken} was booked a moment ago.</p>
                <p className="text-[15px] text-slate">Here are {nearby.length} free times nearby (demo).</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {nearby.map((t) => (
                    <button key={t} type="button" onClick={() => pickTime(t)} className="focus-ring pressable min-h-11 rounded-full border border-line bg-white px-4 font-semibold tabular-nums">
                      {t} {endLabel(t)}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence initial={false}>
            {wheelFrom !== undefined && (
              <TimeWheel
                key="wheel"
                from={wheelFrom ?? draft.startTime ?? derived.window?.from ?? '16:00'}
                hours={derived.hours}
                window={derived.window ?? { from: '08:00', to: '23:00' }}
                onCancel={() => setWheelFrom(undefined)}
                onSet={(t) => {
                  pickTime(t)
                  setWheelFrom(undefined)
                }}
              />
            )}
          </AnimatePresence>
        </section>

        {/* Length */}
        <section aria-labelledby="plan-length" className="scroll-mt-3">
          <h3 id="plan-length" tabIndex={-1} aria-describedby={errorAt('plan-length') ? 'plan-length-error' : undefined} className="label outline-none">How long</h3>
          <FieldError id="plan-length-error" message={errorAt('plan-length')} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              label="Booking unit"
              options={[{ value: 'hour', label: 'Hourly' }, { value: 'day', label: 'Full day' }] as const}
              value={unit}
              onChange={(u) => u !== unit && update({ unit: u, quantity: u === 'hour' ? space.minHours : 1 })}
            />
            <Stepper
              label={unit === 'hour' ? 'Hours' : 'Days'}
              value={quantity}
              min={min}
              max={max}
              onChange={(n) => update({ quantity: n })}
              format={(v) => `${v} ${unit === 'hour' ? (v === 1 ? 'hour' : 'hours') : v === 1 ? 'day' : 'days'}`}
              className="[&_[role=spinbutton]]:min-w-[6.5rem]"
            />
          </div>
          <p className="mt-2 text-[13px] text-slate">
            {unit === 'hour'
              ? `${formatSAR(space.pricePerHour)} / hour${space.offPeak ? ` · ${formatSAR(space.offPeak.pricePerHour)} off-peak` : ''} · minimum ${space.minHours} hours`
              : `${formatSAR(space.pricePerDay)} / day · ${derived.hours} hours a day`}
          </p>
          {unit === 'hour' && space.offPeak && (
            <p className="mt-1 text-[13px] text-slate">Off-peak: {space.offPeak.hours.map(windowLabel).join(' · ')}</p>
          )}
          {derived.offPeakHours > 0 && space.offPeak && (
            <p className="mt-3 rounded-chip bg-mint-tint px-4 py-3 text-[15px]" role="status">
              {derived.offPeakHours === quantity ? `All ${quantity} hours are` : `${derived.offPeakHours} of your ${quantity} hours are`} off-peak:{' '}
              <strong className="tabular-nums">{formatSAR(space.offPeak.pricePerHour)}</strong> an hour instead of {formatSAR(space.pricePerHour)}.
            </p>
          )}
          {dayCheaper && (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-chip bg-mint-tint px-4 py-3 text-[15px]">
              <p>A full day is <strong className="tabular-nums">{formatSAR(space.pricePerDay)}</strong>, less than {formatSAR(space.pricePerHour * quantity)} for {quantity} hours.</p>
              <button type="button" onClick={() => update({ unit: 'day', quantity: 1 })} className="focus-ring min-h-11 shrink-0 rounded-full px-2 font-semibold text-accent">Switch</button>
            </div>
          )}
        </section>

        {/* Guests and track */}
        <section aria-labelledby="plan-guests" className="scroll-mt-3">
          <h3 id="plan-guests" tabIndex={-1} aria-describedby={errorAt('plan-guests') ? 'plan-guests-error' : undefined} className="label outline-none">{crew ? 'People on set (cast and crew)' : 'Guests'}</h3>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <Stepper
              label={crew ? 'People on set' : 'Guests'}
              value={derived.guests ?? 0}
              min={1}
              max={500}
              step={derived.guests && derived.guests >= 20 ? 10 : 1}
              onChange={(n) => update({ guests: n })}
              format={(v) => (derived.guests ? `${v} ${crew ? (v === 1 ? 'person' : 'people') : v === 1 ? 'guest' : 'guests'}` : `– ${crew ? 'people' : 'guests'}`)}
              className="[&_[role=spinbutton]]:min-w-[6.5rem]"
            />
            <div className="flex gap-1.5">
              {(crew ? CREW_CHIPS : GUEST_CHIPS).map((g) => (
                <button key={g} type="button" aria-pressed={derived.guests === g} onClick={() => update({ guests: g })}
                  className={`focus-ring pressable min-h-11 min-w-11 rounded-full border px-2 text-[15px] font-semibold tabular-nums ${derived.guests === g ? 'border-transparent bg-mint text-deep' : 'border-line bg-white'}`}>
                  {g}
                </button>
              ))}
            </div>
          </div>
          {derived.overCapacity && (errorAt('plan-guests') ? <FieldError id="plan-guests-error" message={errorAt('plan-guests')} /> : <p className="mt-2 text-[15px] font-semibold text-danger">{space.name} holds up to {space.capacity} guests.</p>)}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[15px] font-semibold">Booking as</span>
            <SegmentedControl<RenterTrack>
              label="Booking track"
              options={[{ value: 'personal', label: 'Personal' }, { value: 'professional', label: 'Professional' }]}
              value={derived.track}
              onChange={(t) => update({ track: t, nafathVerified: false })}
            />
          </div>
          <p className="mt-2 text-[13px] text-slate">
            {derived.isPro
              ? 'A company with an active Commercial Registration. Public events allowed with a GEA permit. Tax invoice and full contract.'
              : `One person, 18+, a private gathering of up to ${PERSONAL_MAX_GUESTS} guests. No tickets, no permit.`}
          </p>
          {derived.resolution.autoSwitched && (
            <p className="mt-2 rounded-chip bg-sky-tint px-4 py-3 text-[15px]" role="status">{derived.resolution.explanation}</p>
          )}
        </section>

        {/* Public or private */}
        <section aria-labelledby="plan-event">
          <h3 id="plan-event" className="label">Your event</h3>
          <div className="mt-2 divide-y divide-line">
            <Switch checked={Boolean(draft.isPublic)} onChange={(v) => update({ isPublic: v })} className="py-2" description="Anyone can come, not only people you invite">
              Open to the public
            </Switch>
            <Switch checked={Boolean(draft.isTicketed)} onChange={(v) => update({ isTicketed: v })} className="py-2" description="Tickets are sold or issued">
              Tickets
            </Switch>
          </div>
          {derived.needsPermit ? (
            <div className="mt-2 rounded-chip border-l-4 border-accent bg-white px-4 py-3 text-[15px]">
              <p><strong>Public and ticketed events need a GEA permit.</strong> A registered organiser applies; it takes about {GEA_PERMIT_WORKING_DAYS} working days. Earliest date: <strong>{shortDate(derived.earliest)}</strong>.</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[14px] text-slate">
                {likelyPermitSteps(space, derived.guests).map((s) => <li key={s}>{s}</li>)}
              </ul>
              <p className="mt-2 text-[13px] text-slate">{PERMIT_DISCLAIMER}</p>
            </div>
          ) : (
            <p className="mt-1 text-[13px] text-slate">Private, no tickets and up to {PERSONAL_MAX_GUESTS} guests: no GEA permit needed.</p>
          )}
          {derived.tooSoonPermitDate && (
            <div className="mt-2 flex items-center justify-between gap-3 rounded-chip border border-line bg-cloud px-4 py-3 text-[15px]" role="status">
              <p>{shortDate(draft.date!)} is too soon for a GEA permit (about {GEA_PERMIT_WORKING_DAYS} working days).</p>
              <button type="button" onClick={() => pickDate(derived.earliest)} className="focus-ring min-h-11 shrink-0 rounded-full px-2 font-semibold text-accent">Move to {shortDate(derived.earliest)}</button>
            </div>
          )}
        </section>

        {options && occasion && (
          <>
            {/* The occasion's own questions (AC10) */}
            <OccasionQuestions title={`About your ${occasion.short}`} questions={options.questions} answers={draft.answers} onAnswer={answer} error={errorAt('plan-questions')} />

            {/* "Pick N" groups (AC5, AC6) */}
            <ChoiceGroups views={options.choiceGroups} choices={draft.choices} guests={derived.guests} onChange={(id, picks) => update({ choices: { ...draft.choices, [id]: picks } })} error={shown?.groupId ? { groupId: shown.groupId, message: shown.message } : null} pausedVendorIds={pausedVendorIds} />

            {/* Services from vendors and the host (AC3, AC4, AC7, AC11) */}
            <AddOnList
              groups={withoutPicks(options.groups, options.choiceGroups)}
              items={draft.items}
              policyNote={options.policyNote}
              ctx={{ unit, quantity, guests: derived.guests }}
              occasionShort={occasion.short}
              pausedVendorIds={pausedVendorIds}
              onChange={(items) => update({ items })}
            />

            {/* Vendor set-up against the owner's access window (AC21) */}
            {derived.timeline && derived.timeline.rows.length > 0 && (
              <section aria-labelledby="plan-access">
                <h3 id="plan-access" className="label">Vendor set-up</h3>
                <p className="mt-1 text-[13px] text-slate">
                  Vendors can come in from {derived.timeline.windowFrom} and must be out by {derived.timeline.windowTo}. Guests arrive at {derived.timeline.guestsArrive}.
                </p>
                <div className="mt-2">
                  <FitWarnings
                    warnings={derived.warnings}
                    staggerReason={derived.timeline.staggerReason}
                    onFix={(patch) => {
                      update(patch)
                      banner.show({ title: 'Plan updated', body: 'Vendor set-up now fits the space.', icon: 'check', duration: 2500 })
                    }}
                  />
                  {derived.warnings.length === 0 && <p className="text-[15px] text-ink">Every vendor’s set-up and pack-down fits.</p>}
                </div>
              </section>
            )}

            <ChecksList checks={derived.checks} />
          </>
        )}

      </div>
    </Sheet>
  )
}

/** The nearest ancestor that scrolls vertically (the sheet body). */
function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p
  }
  return null
}

/** What Continue found missing: the heading id of its section and the words to show there. */
interface Missing {
  section: string
  message: string
  groupId?: ChoiceGroupId
}

/** Drops catalogue items that a "pick N" group on the same sheet already offers (same name), so nothing shows twice. */
function withoutPicks<G extends { label: string; items: { item: { name: string } }[] }>(groups: G[], views: { group: { options: { label: string }[] } }[]): G[] {
  const names = new Set(views.flatMap((v) => v.group.options.map((o) => o.label.toLowerCase())))
  return groups.map((g) => ({ ...g, items: g.items.filter((o) => !names.has(o.item.name.toLowerCase())) })).filter((g) => g.items.length > 0)
}

const HOUR_OPTIONS: WheelPickerOption<string>[] = Array.from({ length: 15 }, (_, i) => {
  const h = String(8 + i).padStart(2, '0')
  return { value: h, label: h }
})
const MINUTE_OPTIONS: WheelPickerOption<string>[] = ['00', '15', '30', '45'].map((m) => ({ value: m, label: m }))

/** The custom start-time wheel (opens from a long-press on a slot chip or "Other time"). */
function TimeWheel({ from, hours, window, onSet, onCancel }: { from: string; hours: number; window: { from: string; to: string }; onSet: (t: string) => void; onCancel: () => void }) {
  const [h, setH] = useState(() => (HOUR_OPTIONS.some((o) => o.value === from.slice(0, 2)) ? from.slice(0, 2) : '16'))
  const [m, setM] = useState(() => (['00', '15', '30', '45'].includes(from.slice(3, 5)) ? from.slice(3, 5) : '00'))
  const time = `${h}:${m}`
  const end = endTimeOf(time, hours)
  // Only inside the space's bookable hours that day (they end by 23:00: no overnight stays).
  const outside = toMinutes(time) < toMinutes(window.from) || toMinutes(end) > toMinutes(window.to)
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="mt-3 rounded-card border border-line bg-cloud p-3">
        <p className="text-center text-[15px] font-semibold">Custom start time</p>
        <div className="mx-auto mt-1 max-w-[240px]">
          <WheelPickerWrapper className="wheel">
            <WheelPicker options={HOUR_OPTIONS} value={h} onValueChange={setH} optionItemHeight={36} visibleCount={16} />
            <WheelPicker options={MINUTE_OPTIONS} value={m} onValueChange={setM} optionItemHeight={36} visibleCount={16} />
          </WheelPickerWrapper>
        </div>
        <p className={`text-center text-[15px] tabular-nums ${outside ? 'font-semibold text-accent' : 'text-slate'}`} aria-live="polite">
          {outside ? `${time} → ${end} is outside the bookable hours, ${window.from}–${window.to}.` : `${time} → ${end}`}
        </p>
        <div className="mt-2 flex gap-2">
          <Button variant="ghost" onClick={onCancel} className="flex-1 justify-center">Cancel</Button>
          <Button variant="secondary" disabled={outside} onClick={() => onSet(time)} className="flex-1 disabled:opacity-40">Set {time}</Button>
        </div>
      </div>
      <style>{`.wheel [data-rwp-highlight-wrapper]{background:var(--c-white);border-radius:10px;color:var(--c-ink);font-family:var(--sr-font-head);font-weight:600;font-size:20px}.wheel [data-rwp-option]{color:var(--c-slate);font-size:18px;font-variant-numeric:tabular-nums}`}</style>
    </motion.div>
  )
}
