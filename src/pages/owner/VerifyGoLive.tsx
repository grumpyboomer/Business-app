import { motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import Sparkle from '../../components/ai/Sparkle'
import OwnerSteps from '../../components/OwnerSteps'
import ListingGate from '../../components/owner/ListingGate'
import GoLiveCelebration from '../../components/owner/GoLiveCelebration'
import { BottomBar, chipClass, Group, OwnerPage, Row, StepDot } from '../../components/owner/OwnerUi'
import { clearOwnerMemory, OWNER_KEYS, useOwnerMemory } from '../../components/owner/ownerStore'
import { useBanner } from '../../components/shell/Banner'
import { usePageChrome, usePageScroller } from '../../components/shell/PageChrome'
import Sheet from '../../components/shell/Sheet'
import Button from '../../components/ui/Button'
import Switch from '../../components/ui/Switch'
import { COMMISSION_RATE, EVENT_TYPE_LABEL, LAUNCH_OFFER_TEXT, SPACE_TYPE_LABEL } from '../../config/business'
import { NEW_SPACE_AUTOFILL } from '../../data/ownerDemo'
import { DEMO_ACCOUNTS } from '../../lib/journey'
import { hostRequests } from '../../lib/owner'
import { SAMPLE_LISTING_PHOTOS } from '../../data/owner'
import { demoWait } from '../../lib/demo/bus'
import { useDemoStep } from '../../lib/demo/useDemoStep'
import { spring } from '../../lib/motion'
import { suggestPrice } from '../../lib/priceSuggestion'
import { useJourney } from '../../state/JourneyContext'

/**
 * Owner step 4 (iPhone): verify and go live. The seven legal steps are rows; each opens a sheet,
 * and a row turns mint-green when its step is done ("3 of 7 ready"). Go live fires the app's only
 * confetti, sets journey `ownerLive` and shows a banner with a waiting booking request; Done
 * returns to the Spaces tab.
 * Everything is mocked: Nafath, Wathq, documents, IBAN and the OTP. Nothing is uploaded or sent.
 */

type OwnerKind = 'self' | 'company' | 'manager'
type StepId = 'identity' | 'right' | 'licences' | 'visit' | 'rules' | 'payouts' | 'agreement'

const OWNER_KINDS: [OwnerKind, string][] = [
  ['self', 'I own it'],
  ['company', 'A company owns it'],
  ['manager', 'I manage it for the owner'],
]
const VISIT_SLOTS = ['Sun 14 Dec · 10:00', 'Mon 15 Dec · 16:00', 'Tue 16 Dec · 11:00']
const HOUSE_RULES = ['Amplified sound off by 23:00', 'No smoking indoors', 'Women-only bookings welcome', 'Prayer space open to guests', 'Shoes off in the majlis']
const DEMO_OTP = '4821'
/** Demo-only values: a zero IBAN and a made-up company. Never a real account. */
const EXAMPLE_IBAN = 'SA00 0000 0000 0000 0000 4821'
const EXAMPLE_COMPANY = { name: 'Qahtani Family Holdings', cr: '2050 0000 00', vat: '3000 0000 0000 003' }
const EXAMPLE_OWNER = DEMO_ACCOUNTS.owner.name
const AD_LICENCE = '7200 2014'
const pct = `${Math.round(COMMISSION_RATE * 100)}%`

/** Docs the owner attaches, by owner kind. Made-up file names; nothing is uploaded. */
const rightToRentDocs = (kind: OwnerKind): [string, string][] =>
  kind === 'manager'
    ? [
        ['Ejar lease', 'ejar-lease.pdf'],
        ["Landlord's written consent", 'landlord-consent.pdf'],
      ]
    : [['Title deed', 'title-deed.pdf']]
const LICENCE_DOCS: [string, string][] = [
  ['Municipal licence (Balady)', 'balady-licence.pdf'],
  ['Civil Defense approval', 'civil-defense.pdf'],
]

interface VerifyProgress {
  kind: OwnerKind
  nafath: boolean
  company: boolean
  rightDocs: string[]
  licenceDocs: string[]
  visit: string | null
  rules: string[]
  /** The owner has looked at the house rules (until then the row shows its number, like the others). */
  rulesChecked: boolean
  iban: string
  agreed: boolean
  otpSent: boolean
  otp: string
  signed: boolean
}
const START: VerifyProgress = {
  kind: 'self',
  nafath: false,
  company: false,
  rightDocs: [],
  licenceDocs: [],
  visit: null,
  rules: [HOUSE_RULES[0]],
  rulesChecked: false,
  iban: '',
  agreed: false,
  otpSent: false,
  otp: '',
  signed: false,
}
const filled = (kind: OwnerKind): VerifyProgress => ({
  kind,
  nafath: true,
  company: kind === 'company',
  rightDocs: rightToRentDocs(kind).map(([l]) => l),
  licenceDocs: LICENCE_DOCS.map(([l]) => l),
  visit: VISIT_SLOTS[0],
  rules: [HOUSE_RULES[0], HOUSE_RULES[3]],
  rulesChecked: true,
  iban: EXAMPLE_IBAN,
  agreed: true,
  otpSent: true,
  otp: DEMO_OTP,
  signed: true,
})

export default function VerifyGoLive() {
  const { state, dispatch } = useJourney()
  const navigate = useNavigate()
  const banner = useBanner()
  const scroller = usePageScroller()
  usePageChrome({ tabBar: state.ownerLive, footer: state.ownerLive })
  const listing = state.listing
  const [v, setV] = useOwnerMemory<VerifyProgress>(OWNER_KEYS.verify, START)
  const [open, setOpen] = useState<StepId | null>(null)
  const [celebrate, setCelebrate] = useState(0)
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(bannerTimer.current), [])
  // Opening the house rules counts as checking them (step 5 then turns done like the others).
  useEffect(() => {
    if (open === 'rules' && !v.rulesChecked) setV({ rulesChecked: true })
  }, [open, v.rulesChecked, setV])

  const needDocs = rightToRentDocs(v.kind)
  const done: Record<StepId, boolean> = {
    identity: v.nafath && (v.kind !== 'company' || v.company),
    right: needDocs.every(([l]) => v.rightDocs.includes(l)),
    licences: LICENCE_DOCS.every(([l]) => v.licenceDocs.includes(l)),
    visit: v.visit !== null,
    rules: v.rulesChecked,
    payouts: v.iban.replace(/\s/g, '').length >= 24,
    agreement: v.signed,
  }
  const steps: [StepId, string, string][] = [
    ['identity', 'Who you are', done.identity ? (v.kind === 'company' ? `Nafath ✓ · CR ${EXAMPLE_COMPANY.cr}` : 'Verified with Nafath') : 'Nafath, plus CR for a company'],
    ['right', 'Right to rent', done.right ? `${needDocs.length} document${needDocs.length > 1 ? 's' : ''} attached` : v.kind === 'manager' ? 'Ejar lease and landlord consent' : 'Title deed'],
    ['licences', 'Space licences', done.licences ? 'Municipal licence ✓ · Civil Defense ✓' : 'Municipal licence and Civil Defense'],
    ['visit', 'Team visit and photos', v.visit ?? 'Pick a time, free'],
    ['rules', 'House rules', `No overnight stays + ${v.rules.length} more`],
    ['payouts', 'Payouts', done.payouts ? `IBAN ••${v.iban.replace(/\s/g, '').slice(-4)}` : 'Your bank account (IBAN)'],
    ['agreement', 'Owner agreement', done.agreement ? 'Signed with OTP' : 'Sign with a one-time code'],
  ]
  const doneCount = steps.filter(([id]) => done[id]).length
  const ready = doneCount === steps.length
  const firstOpen = steps.find(([id]) => !done[id])?.[0] ?? null

  const goLive = () => {
    if (!ready) {
      if (firstOpen) setOpen(firstOpen)
      return
    }
    clearOwnerMemory(OWNER_KEYS.requests)
    dispatch({ type: 'setOwnerLive', live: true })
    setCelebrate((n) => n + 1)
    scroller.current?.scrollTo({ top: 0 })
    // A request still waiting on the host's other space, to show where requests arrive.
    const r = hostRequests(state.host).find((x) => x.status === 'pending')
    clearTimeout(bannerTimer.current)
    if (r)
      bannerTimer.current = setTimeout(() => {
        banner.show({
          title: 'New booking request',
          body: `${EVENT_TYPE_LABEL[r.event]} · ${r.guests} guests · ${new Date(`${r.date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}`,
          to: `/owner/requests/${r.id}`,
          icon: 'bell',
          duration: 6000,
        })
      }, 1600)
  }

  useDemoStep('owner.golive', async ({ signal }) => {
    if (!state.listing) {
      dispatch({ type: 'setListing', listing: NEW_SPACE_AUTOFILL })
      await demoWait(400, signal)
    }
    if (!state.listing?.pricePerHour) {
      const s = suggestPrice({ type: NEW_SPACE_AUTOFILL.type, city: NEW_SPACE_AUTOFILL.city, sizeSqm: NEW_SPACE_AUTOFILL.sizeSqm }, new Date().getMonth() + 1)
      dispatch({ type: 'setOwnerPrice', pricePerHour: s.hourly, pricePerDay: s.daily })
    }
    if (state.ownerLive) dispatch({ type: 'setOwnerLive', live: false })
    await demoWait(500, signal)
    setV(filled(v.kind))
    await demoWait(1400, signal)
    if (signal.aborted) return
    // Read the freshest state on the next tick: the rows are all green now.
    goLiveRef.current()
    await demoWait(4500, signal)
  })
  const goLiveRef = useRef(goLive)
  goLiveRef.current = goLive

  if (!listing) return <ListingGate step="verify" lead="Then verify it and take it live." />

  const name = listing.name || `Your ${SPACE_TYPE_LABEL[listing.type].toLowerCase()}`

  if (state.ownerLive) {
    return (
      <OwnerPage className="pb-6">
        <GoLiveCelebration fire={celebrate} />
        <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={spring.bouncy} className="px-4 pt-4" aria-labelledby="live-title">
          <div className="card overflow-hidden">
            <div className="relative">
              <img src={SAMPLE_LISTING_PHOTOS[0]} alt="AI-made concept image of the space" className="aspect-[16/9] w-full object-cover" />
              <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-mint px-3 py-1 text-[13px] font-bold uppercase tracking-[0.06em] text-deep">
                <span className="size-2 rounded-full bg-deep" aria-hidden="true" />
                Live
              </span>
              <span className="badge absolute bottom-3 left-3 gap-2 bg-white text-ink">
                <span className="ai-tag">
                  <Sparkle />
                </span>
                Concept photo
              </span>
            </div>
            <div className="p-4">
              <h1 id="live-title" className="font-display text-[26px] font-bold leading-8 text-ink">
                Your space is live
              </h1>
              <p className="mt-1 text-slate">
                {name} · {listing.district ? `${listing.district}, ` : ''}
                {listing.city}
              </p>
              <p className="mt-2 text-[15px] leading-5 text-ink">Documents checked by the Masa7a team (demo).</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="badge-vetted">Municipal licence ✓</span>
                <span className="badge-vetted">Civil Defense ✓</span>
                <span className="badge-permit">REGA ad licence {AD_LICENCE}</span>
              </div>
            </div>
          </div>
        </motion.section>
        <Group title="What happens next">
          <Row title={`Next: team visit ${(v.visit ?? VISIT_SLOTS[0]).split(' · ')[0]}`} subtitle={`${(v.visit ?? VISIT_SLOTS[0]).split(' · ')[1] ?? ''} · listing photos, free`} chevron={false} />
          <Row title="Requests arrive here and on WhatsApp" subtitle="You accept or decline each one" chevron={false} />
          <Row title="Payouts after each event" subtitle={`Through our SAMA-licensed payment partner, ${pct} commission`} chevron={false} />
          <Row title="Launch offer" subtitle={LAUNCH_OFFER_TEXT} chevron={false} />
          <Row title="Keep your licences valid" subtitle="A lapsed licence pauses the listing" chevron={false} />
        </Group>
        <div className="mt-6 flex flex-col gap-3 px-4">
          <Button variant="primary" block onClick={() => navigate('/owner/spaces', { replace: true, state: { back: true } })}>
            Done
          </Button>
          <Button variant="ghost" className="justify-center" onClick={() => navigate('/owner/requests', { state: { tab: true } })}>
            See requests
          </Button>
        </div>
      </OwnerPage>
    )
  }

  const chipDoc = (docs: [string, string][], have: string[], key: 'rightDocs' | 'licenceDocs') => (
    <ul className="divide-y divide-line">
      {docs.map(([label, file]) => {
        const on = have.includes(label)
        return (
          <li key={label} className="flex items-center justify-between gap-3 py-3">
            <span className="min-w-0">
              <span className="block font-semibold text-ink">{label}</span>
              <span className="block text-[14px] leading-5 text-slate">{on ? `${file} · checked within 2 working days` : 'PDF or photo'}</span>
            </span>
            <button type="button" disabled={on} onClick={() => setV({ [key]: [...have, label] })} className={chipClass(on)}>
              {on ? 'Attached ✓' : 'Attach'}
            </button>
          </li>
        )
      })}
    </ul>
  )

  const sheetBody: Record<StepId, ReactNode> = {
    identity: (
      <>
        <div role="group" aria-label="Who owns the space" className="flex flex-wrap gap-2">
          {OWNER_KINDS.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={v.kind === k} onClick={() => setV({ kind: k, rightDocs: [] })} className={chipClass(v.kind === k)}>
              {label}
            </button>
          ))}
        </div>
        <div className="mt-4 rounded-[12px] bg-cloud p-4">
          <p className="label">Nafath · demo</p>
          {v.nafath ? (
            <p className="mt-2 font-semibold text-ink">Verified: {EXAMPLE_OWNER}</p>
          ) : (
            <Button className="mt-3" onClick={() => setV({ nafath: true })}>
              Simulate Nafath approval
            </Button>
          )}
        </div>
        {v.kind === 'company' && (
          <div className="mt-3 rounded-[12px] bg-cloud p-4">
            <p className="label">CR and VAT · Wathq demo</p>
            {v.company ? (
              <p className="mt-2 text-[15px] text-ink">
                <span className="font-semibold">{EXAMPLE_COMPANY.name}</span>
                <br />
                CR {EXAMPLE_COMPANY.cr} · VAT {EXAMPLE_COMPANY.vat}
              </p>
            ) : (
              <Button className="mt-3" onClick={() => setV({ company: true })}>
                Look up company (demo)
              </Button>
            )}
          </div>
        )}
      </>
    ),
    right: (
      <>
        <p className="mb-1 text-[15px] leading-5 text-slate">
          {v.kind === 'manager'
            ? "You manage the space, so we need the Ejar lease and the landlord's written consent to rent it out for events."
            : 'We need the title deed, in your name or the company’s.'}
        </p>
        {chipDoc(needDocs, v.rightDocs, 'rightDocs')}
      </>
    ),
    licences: (
      <>
        <p className="mb-1 text-[15px] leading-5 text-slate">Only licensed spaces go live: a valid municipal licence and Civil Defense approval.</p>
        {chipDoc(LICENCE_DOCS, v.licenceDocs, 'licenceDocs')}
      </>
    ),
    visit: (
      <>
        <p className="mb-3 text-[15px] leading-5 text-slate">We check the space in person and take the listing photos. Free.</p>
        <div role="group" aria-label="Visit time" className="flex flex-col gap-2">
          {VISIT_SLOTS.map((s) => (
            <button key={s} type="button" aria-pressed={v.visit === s} onClick={() => setV({ visit: s })} className={`${chipClass(v.visit === s)} justify-center`}>
              {s}
            </button>
          ))}
        </div>
      </>
    ),
    rules: (
      <>
        <p className="mb-2 text-[15px] leading-5 text-slate">Renters tick each rule before they pay.</p>
        <div className="divide-y divide-line">
          <div className="flex min-h-11 items-center justify-between gap-4 py-2">
            <span className="font-semibold text-ink">No overnight stays</span>
            <span className="text-[15px] text-slate">Always on</span>
          </div>
          {HOUSE_RULES.map((r) => (
            <Switch key={r} className="py-2" checked={v.rules.includes(r)} onChange={(on) => setV({ rules: on ? [...v.rules, r] : v.rules.filter((x) => x !== r) })}>
              {r}
            </Switch>
          ))}
        </div>
      </>
    ),
    payouts: (
      <>
        <p className="text-[15px] leading-5 text-slate">
          Renters pay our SAMA-licensed payment partner, which splits each payment: your share goes straight to your bank. Masa7a never holds the money.
        </p>
        <label className="mt-4 block">
          <span className="label">IBAN</span>
          <input
            className="input mt-2 text-[17px] tabular-nums"
            value={v.iban}
            onChange={(e) => setV({ iban: e.target.value.toUpperCase() })}
            placeholder="SA.. .... .... .... .... ...."
            autoComplete="off"
            aria-describedby="iban-note"
          />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button onClick={() => setV({ iban: EXAMPLE_IBAN })}>Fill demo IBAN</Button>
        </div>
        <p id="iban-note" className="mt-2 text-[13px] leading-[18px] text-slate">
          This is a demo: use the demo IBAN, never a real account number.
        </p>
      </>
    ),
    agreement: (
      <>
        <ul className="divide-y divide-line">
          {[
            ['Commission', `${pct} of each booking. Listing, vetting and photos are free.`],
            ['Licences', 'You keep the municipal licence and Civil Defense approval valid; a lapsed one pauses the listing.'],
            ['No overnight stays', 'Daytime and evening bookings only, as the licences allow.'],
            ['Payments', 'Renters pay the payment partner; Masa7a invoices only its commission and service fee.'],
          ].map(([t, d]) => (
            <li key={t} className="py-2.5">
              <p className="font-semibold text-ink">{t}</p>
              <p className="text-[15px] leading-5 text-slate">{d}</p>
            </li>
          ))}
        </ul>
        <Switch className="mt-2" checked={v.agreed} onChange={(on) => setV({ agreed: on })}>
          I accept the owner agreement and waiver
        </Switch>
        {v.signed ? (
          <p className="mt-3 font-semibold text-ink" role="status">
            Signed with OTP as {EXAMPLE_OWNER}.
          </p>
        ) : !v.otpSent ? (
          <Button className="mt-3" disabled={!v.agreed} onClick={() => setV({ otpSent: true })}>
            Send demo OTP
          </Button>
        ) : (
          <div className="mt-3">
            <label className="block">
              <span className="label">One-time code · demo code {DEMO_OTP}</span>
              <input
                className="input mt-2 w-40 text-[20px] tracking-[0.3em] tabular-nums"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={4}
                value={v.otp}
                onChange={(e) => setV({ otp: e.target.value.replace(/\D/g, '') })}
              />
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={chipClass(false)} onClick={() => setV({ otp: DEMO_OTP })}>
                Use demo code {DEMO_OTP}
              </button>
              <Button disabled={v.otp !== DEMO_OTP} onClick={() => setV({ signed: true })}>
                Sign agreement
              </Button>
            </div>
          </div>
        )}
      </>
    ),
  }

  const openTitle = steps.find(([id]) => id === open)?.[1] ?? 'Step'
  const nextOpen = (from: StepId) => {
    const order = steps.map(([id]) => id)
    return order.slice(order.indexOf(from) + 1).find((id) => !done[id]) ?? null
  }

  return (
    <>
      <OwnerPage>
        <OwnerSteps step={4} />
        <p className="mt-3 px-4 text-[15px] leading-5 text-slate">
          {name} · {listing.district ? `${listing.district}, ` : ''}
          {listing.city}
        </p>
        <section className="mx-4 mt-4 flex items-center gap-4" aria-label="Progress">
          <ProgressRing done={doneCount} total={steps.length} />
          <div>
            <p className="font-display text-[22px] font-bold leading-7 text-ink" aria-live="polite">
              {doneCount} of {steps.length} ready
            </p>
            <p className="text-[15px] leading-5 text-slate">Only verified, licensed spaces go live. The team checks each document.</p>
          </div>
        </section>

        <Group>
          {steps.map(([id, title, subtitle], k) => (
            <Row key={id} leading={<StepDot n={k + 1} done={done[id]} />} title={title} subtitle={subtitle} onClick={() => setOpen(id)} />
          ))}
        </Group>
        <div className="mt-3 px-4">
          <Button variant="ghost" className="-ml-3 text-[15px] font-semibold" onClick={() => setV(filled(v.kind))}>
            Complete every step (demo)
          </Button>
        </div>
      </OwnerPage>

      <BottomBar note={ready ? `Your listing gets REGA ad licence ${AD_LICENCE}.` : 'Finish every step to go live.'}>
        <Button variant="primary" block aria-disabled={!ready} onClick={goLive}>
          {ready ? 'Go live' : `${steps.length - doneCount} step${steps.length - doneCount > 1 ? 's' : ''} left`}
        </Button>
      </BottomBar>

      <Sheet
        open={open !== null}
        onClose={() => setOpen(null)}
        title={openTitle}
        accessory={open && done[open] ? <span className="badge-vetted">Done ✓</span> : undefined}
        detents={open === 'agreement' || open === 'rules' ? [0.92] : 'content'}
        footer={
          open && (
            <Button
              block
              variant={done[open] ? 'secondary' : 'ghost'}
              className={done[open] ? '' : 'justify-center'}
              onClick={() => setOpen(done[open] ? nextOpen(open) : null)}
            >
              {done[open] ? (nextOpen(open) ? 'Next step' : 'Done') : 'Close'}
            </Button>
          )
        }
      >
        {open && sheetBody[open]}
      </Sheet>
    </>
  )
}

/** Progress ring: Deep Mint arc on light, Mint on dark (accent token). */
function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 22
  const c = 2 * Math.PI * r
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true" className="shrink-0 -rotate-90">
      <circle cx="28" cy="28" r={r} fill="none" stroke="var(--c-line)" strokeWidth="6" />
      <motion.circle
        cx="28"
        cy="28"
        r={r}
        fill="none"
        stroke="var(--c-accent)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={c}
        initial={false}
        animate={{ strokeDashoffset: c * (1 - done / total) }}
        transition={spring.smooth}
      />
    </svg>
  )
}
