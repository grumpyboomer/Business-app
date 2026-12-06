import { useCallback, useEffect, useMemo } from 'react'
import { ADDON_HOURS_PER_DAY, DEPOSIT_HOLD } from '../../config/business'
import type { Space } from '../../data/types'
import { earliestBookingDate, resolveTrack, tooSoonForPersonal } from '../../lib/bookingTrack'
import { endTimeOf, hoursPerDay, localISODate } from '../../lib/checkout'
import { bookableWindowOn, offPeakHoursOf, windowHours } from '../../lib/hours'
import { bookingCatalogue, type BookingDraft } from '../../lib/journey'
import { buildTimeline, firstIncomplete, fitWarnings, resolveOptions, runChecks, vendorVisits } from '../../lib/options'
import { tooSoonForPermit } from '../../lib/permits'
import { effectiveRules } from '../../data/spaceRules'
import { priceBooking, validateBooking } from '../../lib/pricing'
import { useJourney } from '../../state/JourneyContext'

/**
 * The booking draft for one space, plus everything worked out from it (track, price, timing,
 * lead-time checks). Shared by the space page, the Plan sheet and Review & sign.
 * Starts the draft for this space if it isn't the current one (`ensure`).
 */
export function useBookingDraft(space: Space | undefined, { ensure = false }: { ensure?: boolean } = {}) {
  const { state, dispatch } = useJourney()
  const draft = space && state.draft?.spaceId === space.id ? state.draft : null

  useEffect(() => {
    if (ensure && space && state.draft?.spaceId !== space.id) dispatch({ type: 'selectSpace', spaceId: space.id })
  }, [ensure, space, state.draft?.spaceId, dispatch])

  const update = useCallback(
    (patch: Partial<Omit<BookingDraft, 'spaceId'>>) => dispatch({ type: 'updateDraft', patch }),
    [dispatch],
  )

  const derived = useMemo(() => {
    if (!space || !draft) return null
    const guests = draft.guests ?? state.brief?.guests ?? null
    const needsPermit = Boolean(draft.isPublic || draft.isTicketed)
    const resolution = resolveTrack({ chosenTrack: draft.track, isPublic: Boolean(draft.isPublic), isTicketed: Boolean(draft.isTicketed), guests })
    const track = resolution.effectiveTrack
    const problem = validateBooking(space, draft.unit, draft.quantity)
    const catalogue = bookingCatalogue(space.id, state.vendor.catalogue)
    // A full day is the space's whole bookable window that day, up to the usual 10 hours.
    const window = draft.date ? bookableWindowOn(space, draft.date) : null
    const fullDayHours = window ? Math.min(ADDON_HOURS_PER_DAY, windowHours(window)) : ADDON_HOURS_PER_DAY
    const hours = hoursPerDay(draft.unit, draft.quantity, fullDayHours)
    /** Hours of this booking inside the off-peak window (cheaper rate). */
    const offPeakHours = draft.unit === 'hour' ? offPeakHoursOf(space, draft.date, draft.startTime, hours) : 0
    const breakdown = problem
      ? null
      : priceBooking({ space, unit: draft.unit, quantity: draft.quantity, items: draft.items, choices: draft.choices, guests, track, catalogue, offPeakHours })
    const endTime = draft.startTime ? endTimeOf(draft.startTime, hours) : null
    const today = localISODate()
    const earliest = earliestBookingDate(today, needsPermit)
    const tooSoonPermitDate = Boolean(needsPermit && draft.date && tooSoonForPermit(draft.date, today))
    const tooSoonPrivateDate = Boolean(!needsPermit && draft.date && tooSoonForPersonal(draft.date, today))
    const overCapacity = guests !== null && guests > space.capacity
    // Occasion-aware options, the vendor timeline and the checks (4 Dec 2026, spec 04 §5a).
    const rules = effectiveRules(space.id, state.vendor.ruleEdits[space.id])
    const options = draft.occasion ? resolveOptions({ space, occasion: draft.occasion, date: draft.date, today, rules, catalogue }) : null
    const visits = vendorVisits(draft.items, draft.choices, catalogue)
    const timeline =
      draft.startTime && endTime
        ? buildTimeline({ start: draft.startTime, end: endTime, guestsArrive: draft.guestsArrive, guestsLeave: draft.guestsLeave, access: rules.access, visits })
        : null
    const warnings = timeline && draft.startTime && endTime ? fitWarnings(timeline, visits, { unit: draft.unit, quantity: draft.quantity, startTime: draft.startTime, endTime }) : []
    const checks = draft.occasion ? runChecks({ space, occasion: draft.occasion, rules, guests, endTime, isPublic: needsPermit }) : []
    const missingGroup = options ? firstIncomplete(options.choiceGroups, draft.choices) : null
    const incomplete = missingGroup?.message ?? null
    return {
      rules,
      options,
      visits,
      timeline,
      warnings,
      checks,
      incomplete,
      /** The required choice group still open (e.g. the film), so the Plan sheet can scroll to it. */
      incompleteGroup: missingGroup?.groupId ?? null,
      /** A vendor prices something later: the booking becomes a request. */
      request: Boolean(breakdown?.request),
      catalogue,
      guests,
      needsPermit,
      resolution,
      track,
      isPro: track === 'professional',
      problem,
      breakdown,
      hours,
      offPeakHours,
      /** The space's bookable window on the chosen date (null: no date yet, or closed that day). */
      window,
      endTime,
      today,
      earliest,
      tooSoonPermitDate,
      tooSoonPrivateDate,
      tooSoon: tooSoonPermitDate || tooSoonPrivateDate,
      overCapacity,
      deposit: DEPOSIT_HOLD[track],
      /** Date, start time, a valid length, a guest count within capacity, and an allowed date. */
      planReady: Boolean(draft.date && draft.startTime && breakdown && !overCapacity && !(tooSoonPermitDate || tooSoonPrivateDate) && !incomplete),
    }
  }, [space, draft, state.brief?.guests, state.vendor.catalogue, state.vendor.ruleEdits])

  return { draft, update, derived, dispatch, state }
}

export type BookingDerived = NonNullable<ReturnType<typeof useBookingDraft>['derived']>
