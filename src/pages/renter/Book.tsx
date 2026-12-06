import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import type { HoldToConfirmHandle } from '../../components/booking/HoldToConfirm'
import Money from '../../components/booking/Money'
import NafathSheet, { type NafathStage } from '../../components/booking/NafathSheet'
import PaySheet from '../../components/booking/PaySheet'
import PlanSheet from '../../components/booking/PlanSheet'
import PriceSheet from '../../components/booking/PriceSheet'
import ReviewRow from '../../components/booking/ReviewRow'
import RulesSheet from '../../components/booking/RulesSheet'
import { useBookingDraft } from '../../components/booking/useBookingDraft'
import { clearSessionKeys, useSessionState } from '../../components/booking/useSessionState'
import WaiverSheet, { waiverClauses } from '../../components/booking/WaiverSheet'
import { useThread } from '../../components/chat/inboxStore'
import { usePageChrome, usePageScroller } from '../../components/shell/PageChrome'
import { useReduceMotion } from '../../components/shell/ReduceMotion'
import Sheet from '../../components/shell/Sheet'
import SpaceImage from '../../components/SpaceImage'
import Button from '../../components/ui/Button'
import { CANCELLATION_TERMS, SPACE_TYPE_LABEL } from '../../config/business'
import { OCCASIONS } from '../../config/occasions'
import { vendorName } from '../../data/vendors'
import { getSpace } from '../../data/spaces'
import type { Space } from '../../data/types'
import {
  DEFAULT_EXAMPLE_CR,
  EXAMPLE_NAFATH_PERSONAL,
  EXAMPLE_NAFATH_SIGNATORY,
  INITIAL_PRO_DOCUMENTS,
  allProDocumentsResolved,
  lookupExampleCR,
  type PermitRoute,
  type ProDocumentsState,
} from '../../lib/bookingTrack'
import {
  allHouseRulesTicked,
  allWaiverClausesTicked,
  getHouseRules,
  getWaiverClauses,
  paymentMethodLabel,
  paymentMethodsForTrack,
  shortDate,
  DEMO_OTP_CODE,
} from '../../lib/checkout'
import { enquiryDraftPatch, liveStatus } from '../../lib/chat/offers'
import { otherParty } from '../../lib/chat/rules'
import { demoWait } from '../../lib/demo/bus'
import { useDemoStep } from '../../lib/demo/useDemoStep'
import { makeReference } from '../../lib/journey'
import { isLicensed } from '../../lib/licences'
import { formatSAR } from '../../lib/pricing'

/**
 * Renter: Review & sign (`/book/:id`, DECISION-BRIEF §4 S1). One page of rows that turn
 * mint-green ("3 of 5 ready"): the booking (reopens the Plan sheet), price details, identity
 * (Nafath + PDPL), house rules, the waiver and the payment method, with cancellation always
 * visible. "Sign & pay" opens the Masa7a Pay sheet (demo OTP + press and hold).
 */
export default function Book() {
  const { id = '' } = useParams()
  const space = getSpace(id)
  if (!space) return <NotFound />
  return <Review key={space.id} space={space} />
}

function NotFound() {
  usePageChrome({ title: 'Review & sign' })
  return (
    <section className="px-5 py-16">
      <h1 className="font-display text-[28px] font-semibold">We couldn't find that space</h1>
      <Link to="/find" className="btn-secondary mt-6">Find a venue</Link>
    </section>
  )
}

type RowId = 'booking' | 'identity' | 'rules' | 'waiver' | 'payment'
type SheetId = 'plan' | 'price' | 'identity' | 'rules' | 'waiver' | 'payment' | 'pay' | null

function Review({ space }: { space: Space }) {
  usePageChrome({ title: 'Review & sign', tabBar: false, footer: false })
  const navigate = useNavigate()
  const scroller = usePageScroller()
  const reduced = useReduceMotion()
  const { draft, update, derived, dispatch } = useBookingDraft(space, { ensure: true })
  const key = (k: string) => `sr-book-${space.id}-${k}`
  const [sheet, setSheet] = useState<SheetId>(null)
  const [nafathStage, setNafathStage] = useSessionState<NafathStage>(key('nafath'), 'consent')
  const [privateOk, setPrivateOk] = useSessionState(key('private'), false)
  const [rulesTicked, setRulesTicked] = useSessionState<Record<string, boolean>>(key('rules'), {})
  const [clausesTicked, setClausesTicked] = useSessionState<Record<string, boolean>>(key('waiver'), {})
  const [docs, setDocs] = useSessionState<ProDocumentsState>(key('docs'), INITIAL_PRO_DOCUMENTS)
  const [permitRoute, setPermitRoute] = useSessionState<PermitRoute>(key('permit'), 'registered-organiser')
  const [authorised, setAuthorised] = useSessionState(key('authorised'), false)
  const [otp, setOtp] = useState('')
  const [nudge, setNudge] = useState<RowId | null>(null)
  const rowRefs = useRef<Partial<Record<RowId, HTMLElement | null>>>({})
  const hold = useRef<HoldToConfirmHandle | null>(null)
  const bar = useRef<HTMLDivElement | null>(null)
  // The latest "done" map, read after a sheet closes (BK-F, AC-F2).
  const doneRef = useRef<Record<RowId, boolean> | null>(null)

  // Request to book from a chat question (CH-H): fill in the question's date, hours, guests and
  // occasion once per question (a refresh keeps what the renter changed since).
  const location = useLocation()
  const fromEnquiry = (location.state as { fromEnquiry?: string } | null)?.fromEnquiry
  const enquiry = useThread(fromEnquiry)
  const fromThisSpace = enquiry && (!enquiry.thread.context.spaceId || enquiry.thread.context.spaceId === space.id) ? enquiry : null
  const [prefilled, setPrefilled] = useSessionState(key('enquiry'), '')
  useEffect(() => {
    if (!draft || !fromThisSpace || prefilled === fromThisSpace.thread.id) return
    setPrefilled(fromThisSpace.thread.id)
    update(enquiryDraftPatch(fromThisSpace.thread, space))
  }, [draft, fromThisSpace, prefilled]) // eslint-disable-line react-hooks/exhaustive-deps
  const acceptedOffer = [...(fromThisSpace?.messages ?? [])].reverse().find((m) => m.card?.type === 'offer' && liveStatus(m.card) === 'accepted')?.card

  // Keep focused rows and their actions clear of the pinned bar (WCAG 2.4.11).
  useEffect(() => {
    const root = scroller.current
    const el = bar.current
    if (!root || !el) return
    const set = () => { root.style.scrollPaddingBottom = `${el.offsetHeight + 12}px` }
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.style.scrollPaddingBottom = ''
    }
  })

  // --- Autopilot (registered before any early return) ---------------------------------
  useDemoStep('book.next', async ({ signal }) => {
    const wait = (ms: number) => demoWait(ms, signal)
    setSheet('identity')
    await wait(900)
    update({ pdplConsent: true })
    await wait(800)
    if (signal.aborted) return
    setNafathStage('match')
    await wait(2700)
    if (signal.aborted) return
    if (isPro) {
      const res = lookupExampleCR(DEFAULT_EXAMPLE_CR)
      if (res.ok) update({ company: res.company })
    } else setPrivateOk(true)
    await wait(900)
    setSheet(null)
    await wait(700)
    if (signal.aborted) return
    setSheet('rules')
    await wait(800)
    await wait(600)
    if (signal.aborted) return
    setRulesTicked(Object.fromEntries(houseRules.map((r) => [r.id, true])))
    if (isPro) setDocs({ insurance: { mode: 'attached', fileName: 'bright-lane-insurance.pdf', isExample: true }, 'operating-plan': { mode: 'attached', fileName: 'operating-plan.pdf', isExample: true }, 'vendor-list': { mode: 'deadline' } })
    await wait(600)
    setSheet(null)
    await wait(700)
    if (signal.aborted) return
    setSheet('waiver')
    await wait(800)
    await wait(600)
    if (signal.aborted) return
    setClausesTicked(Object.fromEntries(clauses.map((c) => [c.id, true])))
    if (isPro) setAuthorised(true)
    await wait(600)
    setSheet(null)
    await wait(900)
  })
  useDemoStep('book.pay', async ({ signal }) => {
    openPay()
    await demoWait(1000, signal)
    for (let i = 1; i <= DEMO_OTP_CODE.length; i++) {
      if (signal.aborted) return
      setOtp(DEMO_OTP_CODE.slice(0, i))
      await demoWait(260, signal)
    }
    await demoWait(700, signal)
    if (signal.aborted) return
    await hold.current?.start()
    await demoWait(400, signal)
  })

  if (!isLicensed(space)) {
    return (
      <section className="px-5 py-10">
        <h1 className="font-display text-[24px] font-semibold">Not bookable yet</h1>
        <p className="mt-2 text-slate">We list a space only once its municipal licence and Civil Defense approval are checked.</p>
        <Link to={`/space/${space.id}`} className="btn-secondary mt-6">Back to the space</Link>
      </section>
    )
  }
  if (!draft || !derived) return <p className="p-6 text-slate">Loading…</p>

  const isPro = derived.isPro
  const houseRules = getHouseRules(space.capacity)
  const clauses = waiverClauses(getWaiverClauses(derived.track, derived.needsPermit, derived.deposit))
  const methods = paymentMethodsForTrack(derived.track)
  const method = methods.some((m) => m.id === draft.paymentMethod) ? draft.paymentMethod : 'mada'
  const who = isPro ? EXAMPLE_NAFATH_SIGNATORY : EXAMPLE_NAFATH_PERSONAL
  const signatory = draft.signatoryName || (isPro ? draft.company?.signatory || EXAMPLE_NAFATH_SIGNATORY.name : EXAMPLE_NAFATH_PERSONAL.name)
  const signatoryTitle = draft.signatoryTitle || (isPro ? EXAMPLE_NAFATH_SIGNATORY.role : 'Individual renter')

  const verified = draft.pdplConsent && draft.nafathVerified && nafathStage === 'verified'
  const done: Record<RowId, boolean> = {
    booking: derived.planReady,
    identity: verified && (isPro ? Boolean(draft.company) : privateOk),
    rules: allHouseRulesTicked(rulesTicked, houseRules) && (!isPro || allProDocumentsResolved(docs)),
    waiver: allWaiverClausesTicked(clausesTicked, clauses) && (!isPro || (authorised && signatory.trim().length > 0)),
    payment: true,
  }
  const order: RowId[] = ['booking', 'identity', 'rules', 'waiver', 'payment']
  const ready = order.filter((r) => done[r]).length
  const left = order.length - ready
  const allDone = left === 0 && Boolean(derived.breakdown)
  doneRef.current = done

  function openPay() {
    if (draft && draft.paymentMethod !== method) update({ paymentMethod: method })
    setSheet('pay')
  }
  /** Scrolls a row so its top sits in the top third of the page, under the nav bar. */
  const scrollToRow = (r: RowId) => {
    const el = rowRefs.current[r]
    const root = scroller.current
    if (!el || !root) return
    const offset = Math.max(110, Math.round(root.clientHeight * 0.18))
    root.scrollTo({ top: el.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop - offset, behavior: reduced ? 'auto' : 'smooth' })
  }
  const signAndPay = () => {
    if (allDone) return openPay()
    const first = order.find((r) => !done[r])!
    scrollToRow(first)
    setNudge(first)
    window.setTimeout(() => setNudge(null), 1600)
  }

  const confirm = () => {
    const now = new Date().toISOString()
    const reference = makeReference()
    update({ paymentMethod: method, signatoryName: signatory.trim(), signatoryTitle: signatoryTitle.trim(), waiverSignedAt: now })
    dispatch({ type: 'confirm', reference, confirmedAt: now })
    dispatch({ type: 'setTabPath', tab: 'explore', path: `/space/${space.id}` })
    clearSessionKeys(`sr-book-${space.id}-`)
    setSheet(null)
    navigate(`/bookings/${reference}`, { replace: true, state: { justBooked: true, tab: true } })
  }

  const occasionName = draft.occasion ? OCCASIONS[draft.occasion].label : null
  // One name per vendor on the booking (house items show as Masa7a Essentials).
  const vendorIds = [...new Set([...(derived.breakdown?.addOnLines ?? []), ...(derived.breakdown?.quoteLines ?? [])].map((l) => l.vendorId).filter((v): v is string => Boolean(v)))]
  const vendorNames = vendorIds.map((v) => (v === 'host' ? 'The host' : vendorName(v)))
  const setRef = (r: RowId) => (el: HTMLElement | null) => {
    rowRefs.current[r] = el
  }
  const close = () => setSheet(null)
  // After a review sheet's Done (or swipe down), bring the next open row into view (AC-F2).
  const closeAndNext = () => {
    setSheet(null)
    window.setTimeout(() => {
      const d = doneRef.current
      const next = d && order.find((r) => !d[r])
      if (next) scrollToRow(next)
    }, reduced ? 30 : 360)
  }

  return (
    <div className="px-4 pb-[calc(110px+var(--safe-bottom))] pt-2">
      <p className="label">Last step · Review and sign</p>
      <div className="mt-2 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={order.length} aria-valuenow={ready} aria-label="Ready">
          <motion.div className="h-full rounded-full" style={{ background: 'var(--sr-gradient-aurora)', originX: 0 }} animate={{ scaleX: ready / order.length }} initial={false} transition={{ type: 'spring', visualDuration: 0.4, bounce: 0 }} />
        </div>
        <span className="text-[15px] font-semibold tabular-nums" aria-live="polite">{ready} of {order.length} ready</span>
      </div>

      {fromThisSpace && (
        <p className="mt-3 rounded-card bg-mint-tint px-4 py-3 text-[15px] leading-[21px] text-ink" role="status">
          From your chat with {otherParty(fromThisSpace.thread, 'renter').name.split(' ')[0]}: the date, hours and guests are filled in.
          {acceptedOffer?.type === 'offer' && <> Offer accepted: <strong className="tabular-nums"><bdi>{formatSAR(acceptedOffer.amountSAR)}</bdi></strong> for the space.</>}
          {' '}Nothing is booked until you sign and pay.
        </p>
      )}

      <div className="mt-4 space-y-3">
        <ReviewRow
          ref={setRef('booking')}
          title="Your booking"
          done={done.booking}
          highlight={nudge === 'booking'}
          action="Change"
          onAction={() => setSheet('plan')}
          summary={draft.date && draft.startTime ? (
            <>{occasionName ? `${occasionName} · ` : ''}{shortDate(draft.date)} · {draft.startTime}–{derived.endTime} · {derived.guests ?? '?'} guests</>
          ) : 'Choose a date and a start time'}
        >
          <div className="flex items-center gap-3">
            <SpaceImage space={space} kind="empty" compact className="size-16 shrink-0 rounded-chip" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{space.name}</p>
              <p className="text-[14px] text-slate">{SPACE_TYPE_LABEL[space.type]} · {space.district}, {space.city}</p>
              <p className="mt-0.5 text-[14px]">{isPro ? 'Business event' : 'Private event'}{derived.needsPermit ? ' · open to the public' : ''}</p>
            </div>
          </div>
          {derived.tooSoon && <p className="mt-2 font-semibold text-danger" role="status">This date is too soon. Change it to continue.</p>}
          {derived.incomplete && <p className="mt-2 font-semibold text-danger" role="status">{derived.incomplete}</p>}
          {derived.warnings.length > 0 && (
            <div className="mt-2" role="status">
              <p className="font-semibold text-danger">{derived.warnings[0].message}</p>
              <Button variant="link" onClick={() => setSheet('plan')} className="-ml-2">Fix it</Button>
            </div>
          )}
        </ReviewRow>

        {vendorNames.length > 0 && (
          <ReviewRow
            plain
            done
            title="Services"
            action="Change"
            onAction={() => setSheet('plan')}
            summary={<>{vendorNames.join(', ')} · Each vendor confirms within 24 h{derived.request ? '. One price arrives later: this booking is sent as a request.' : ''}</>}
          />
        )}

        <ReviewRow
          plain
          done
          title="Price"
          action="Details"
          onAction={() => setSheet('price')}
          summary={derived.breakdown ? (
            <><strong className="text-ink tabular-nums"><Money value={derived.breakdown.total} /></strong> total · {formatSAR(derived.deposit)} deposit hold, not charged</>
          ) : derived.problem?.message ?? 'Choose a valid booking length'}
        />

        <ReviewRow
          ref={setRef('identity')}
          title="Identity · Nafath"
          done={done.identity}
          highlight={nudge === 'identity'}
          action={done.identity ? 'Change' : 'Verify'}
          onAction={() => setSheet('identity')}
          summary={done.identity
            ? `Verified · ${who.name} · 18+${isPro && draft.company ? ` · ${draft.company.name}` : ''}`
            : 'PDPL consent first, then approve in Nafath'}
        />

        <ReviewRow
          ref={setRef('rules')}
          title={isPro ? 'House rules and documents' : 'House rules'}
          done={done.rules}
          highlight={nudge === 'rules'}
          action={done.rules ? 'Change' : 'Agree'}
          onAction={() => setSheet('rules')}
          summary={done.rules ? `${houseRules.length} rules agreed${isPro ? ' · documents sorted' : ''} · no overnight stays` : allHouseRulesTicked(rulesTicked, houseRules) ? 'Rules agreed · documents still open' : `${houseRules.length} rules · one switch to agree`}
        />

        <ReviewRow
          ref={setRef('waiver')}
          title="Agreement and waiver"
          done={done.waiver}
          highlight={nudge === 'waiver'}
          action={done.waiver ? 'Change' : 'Read'}
          onAction={() => setSheet('waiver')}
          summary={done.waiver ? 'Accepted · you sign with the code at payment' : 'Deposit, damage and liability · one switch to accept'}
        />

        <ReviewRow
          ref={setRef('payment')}
          title="Payment method"
          done={done.payment}
          action="Change"
          onAction={() => setSheet('payment')}
          summary={method === 'mada' ? 'mada •• 4821' : paymentMethodLabel(method)}
        />

        <ReviewRow plain done title="Cancellation" summary={<ul className="mt-1 space-y-0.5">{CANCELLATION_TERMS.map((t) => <li key={t}>{t}</li>)}</ul>} />
      </div>

      {/* The SAMA payment paragraph lives once, on the receipt (P2-4). */}
      <p className="mt-4 text-[13px] text-slate">
        The deposit is a hold, not a charge. By continuing you agree that your details are processed under the PDPL for this booking.
      </p>
      <Button variant="link" onClick={() => navigate('/privacy')} className="-ml-2 text-[13px]">Privacy notice</Button>

      {/* Pinned call to action */}
      <div ref={bar} className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 px-4 pt-3 backdrop-blur-sm" style={{ paddingBottom: 'max(var(--safe-bottom), 12px)' }}>
        <div className="mx-auto max-w-xl">
          <Button variant="primary" block onClick={signAndPay} aria-disabled={!allDone} className="text-[17px]">
            {allDone && derived.breakdown ? <>Sign &amp; pay · <Money value={derived.breakdown.total} /></> : `${left} ${left === 1 ? 'row' : 'rows'} left`}
          </Button>
        </div>
      </div>

      <PlanSheet open={sheet === 'plan'} onClose={closeAndNext} space={space} onDone={closeAndNext} doneLabel="Save" />
      <PriceSheet open={sheet === 'price'} onClose={close} breakdown={derived.breakdown} />
      <NafathSheet
        open={sheet === 'identity'}
        onClose={closeAndNext}
        isPro={isPro}
        stage={nafathStage}
        setStage={setNafathStage}
        consent={draft.pdplConsent}
        setConsent={(v) => update({ pdplConsent: v })}
        onApproved={() => {
          update({ nafathVerified: true })
          setNafathStage('verified')
        }}
        company={draft.company}
        setCompany={(c) => update({ company: c })}
        privateOk={privateOk}
        setPrivateOk={setPrivateOk}
      />
      <RulesSheet open={sheet === 'rules'} onClose={closeAndNext} rules={houseRules} ticked={rulesTicked} setTicked={setRulesTicked} isPro={isPro} needsPermit={derived.needsPermit} docs={docs} setDocs={setDocs} permitRoute={permitRoute} setPermitRoute={setPermitRoute} />
      <WaiverSheet
        open={sheet === 'waiver'}
        onClose={closeAndNext}
        clauses={clauses}
        ticked={clausesTicked}
        setTicked={setClausesTicked}
        isPro={isPro}
        company={draft.company}
        signatory={signatory}
        signatoryTitle={signatoryTitle}
        setSignatory={(n, t) => update({ signatoryName: n, signatoryTitle: t })}
        authorised={authorised}
        setAuthorised={setAuthorised}
      />
      <Sheet open={sheet === 'payment'} onClose={close} title="Payment method">
        <fieldset className="space-y-2 pb-2">
          <legend className="sr-only">Payment method</legend>
          {methods.map((m) => (
            <label key={m.id} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-card border p-3 ${method === m.id ? 'border-accent bg-mint-tint' : 'border-line'}`}>
              <input type="radio" name="pay" checked={method === m.id} onChange={() => update({ paymentMethod: m.id })} className="mt-1 size-5 accent-[var(--c-accent)]" />
              <span><span className="block font-semibold">{m.label}</span><span className="text-[14px] text-slate">{m.subtitle}</span></span>
            </label>
          ))}
          <p className="pt-1 text-[13px] text-slate">A SAMA-licensed payment partner takes the payment, with split payouts to the owner. No money is taken in the preview.</p>
        </fieldset>
      </Sheet>
      {derived.breakdown && (
        <PaySheet
          open={sheet === 'pay'}
          onClose={close}
          breakdown={derived.breakdown}
          methodLabel={method === 'mada' ? 'mada •• 4821' : paymentMethodLabel(method)}
          mobile={isPro ? '05• ••• ••85' : EXAMPLE_NAFATH_PERSONAL.mobileMasked}
          otp={otp}
          setOtp={setOtp}
          holdRef={hold}
          onDone={confirm}
        />
      )}
    </div>
  )
}
