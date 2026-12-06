import { AnimatePresence, animate, motion, useMotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import AiTag, { PreviewBadge } from '../../components/ai/AiTag'
import WhySheet from '../../components/ai/WhySheet'
import PlanSheet, { type PlanSheetControls } from '../../components/booking/PlanSheet'
import PriceSheet from '../../components/booking/PriceSheet'
import StickyBookBar from '../../components/booking/StickyBookBar'
import { useBookingDraft } from '../../components/booking/useBookingDraft'
import { useBanner } from '../../components/shell/Banner'
import { usePageChrome, usePageScroller } from '../../components/shell/PageChrome'
import { useReduceMotion } from '../../components/shell/ReduceMotion'
import { useShell } from '../../components/shell/ShellContext'
import { setNextStackTransition } from '../../components/shell/StackOutlet'
import Avatar, { type Gender } from '../../components/Avatar'
import Fold from '../../components/Fold'
import { firstName, ownerOfSpace } from '../../data/owners'
import { useAskSheet } from '../../components/chat/AskSheet'
import Button from '../../components/ui/Button'
import HeroCompare, { heroAngles, type HeroCompareHandle } from '../../components/HeroCompare'
import { useSpaceTourDemo } from '../../components/LookAround'
import Sheet from '../../components/shell/Sheet'
import SpaceImage from '../../components/SpaceImage'
import Sparkle from '../../components/ai/Sparkle'
import Chip from '../../components/ui/Chip'
import Emoji from '../../components/ui/Emoji'
import IconButton from '../../components/ui/IconButton'
import { CANCELLATION_TERMS, EVENT_TYPE_LABEL, SPACE_TYPE_LABEL } from '../../config/business'
import { getSpace } from '../../data/spaces'
import type { AngleNumber, Space } from '../../data/types'
import { addDays, dateStrip, freeStartTimes, getHouseRules } from '../../lib/checkout'
import { PRIVACY_LABEL, amenityTagsOf } from '../../lib/amenities'
import { bookableHoursOf, daysLabel, hoursInSentence } from '../../lib/hours'
import { demoWait } from '../../lib/demo/bus'
import { ACCESS_EMOJI, AMENITY_EMOJI, EVENT_EMOJI, amenityEmoji } from '../../lib/emoji'
import { useDemoStep } from '../../lib/demo/useDemoStep'
import { isLicensed, licenceChips } from '../../lib/licences'
import { effectiveBrief, matchSpaces } from '../../lib/match'
import { spring } from '../../lib/motion'
import { PERMIT_DISCLAIMER, likelyPermitSteps } from '../../lib/permits'
import { getAngle, previewEventFor, previewEvents } from '../../lib/photos'
import { formatSAR } from '../../lib/pricing'
import Icon from '../../components/ui/Icon'
import '../../styles/setup-toggle.css'

/**
 * Renter: the space page (DECISION-BRIEF §1 #4, #6, #7 and the honourable mentions).
 * Hero carousel with pill dots (the shared-photo morph target) where each photo compares empty
 * with its AI set-up preview, the 360° chip on the hero (the tour itself belongs to the tour360
 * track), a section tab bar that slides in after the hero, the trust number, Saudi-needs chips,
 * and a sticky booking bar that opens the Plan sheet.
 *
 * Benchmark R5 (6 Dec): a space whose licences are still being checked shows "New" instead of a
 * rating and has no Reviews; the hero has a "1 / 4" counter that opens All photos; Share falls back
 * to copying the link; the owner card shows the reply time; the standard amenities are a "Key facts"
 * grid with emoji.
 *
 * Baraa's asks (6 Dec): the set-up toggle is a ✦ icon button beside Share and Save (a turning Aurora
 * ring, a quick flip when tapped), the "AI preview for …" caption is gone (the photo carries the
 * "Set-up preview, not a photo" badge while a preview shows), the event chips sit under the title
 * block, and "Choose date and time" is the price card's main button.
 */

const SECTIONS = [
  { id: 'setup', label: 'Photos' },
  { id: 'details', label: 'Details' },
  { id: 'rules', label: 'Rules' },
  { id: 'reviews', label: 'Reviews' },
] as const
type SectionId = (typeof SECTIONS)[number]['id']

/** The six standard facts shown as a grid with emoji (only where the space has them). */
const KEY_FACT_EMOJI = [AMENITY_EMOJI.ac, AMENITY_EMOJI.washroom, AMENITY_EMOJI.parking, AMENITY_EMOJI.power, AMENITY_EMOJI.wifi, AMENITY_EMOJI.kitchen] as const

export default function SpacePage() {
  const { id = '' } = useParams()
  const space = getSpace(id)
  if (!space) return <NotFound />
  return <SpaceScreen key={space.id} space={space} />
}

function NotFound() {
  usePageChrome({ title: 'Space not found' })
  return (
    <section className="px-5 py-16">
      <h1 className="font-display text-[28px] font-semibold">We couldn't find that space</h1>
      <Link to="/find" className="btn-secondary mt-6">Find a venue</Link>
    </section>
  )
}

function SpaceScreen({ space }: { space: Space }) {
  const navigate = useNavigate()
  const owner = ownerOfSpace(space.id)
  const ask = useAskSheet()
  const location = useLocation()
  const shell = useShell()
  const scroller = usePageScroller()
  const reduced = useReduceMotion()
  const banner = useBanner()
  const { draft, derived, state, dispatch } = useBookingDraft(space)
  usePageChrome({ title: space.name, hideNavBar: true, tabBar: false })

  const brief = state.brief
  const b = brief ? effectiveBrief(brief) : null
  const match = useMemo(() => (brief ? matchSpaces(brief).find((m) => m.space.id === space.id) ?? null : null), [brief, space.id])
  const licensed = isLicensed(space)
  const shortlisted = state.shortlist.includes(space.id)
  const sections = licensed ? SECTIONS : SECTIONS.filter((s) => s.id !== 'reviews')
  const [photosOpen, setPhotosOpen] = useState(false)

  const [planOpen, setPlanOpen] = useState(false)
  const [priceOpen, setPriceOpen] = useState(false)
  const [whyOpen, setWhyOpen] = useState(false)
  const [heroGone, setHeroGone] = useState(false)
  const [priceInView, setPriceInView] = useState(true)
  const [active, setActive] = useState<SectionId>('setup')
  const heroRef = useRef<HTMLDivElement>(null)
  const priceRef = useRef<HTMLDivElement>(null)
  const sectionRefs = useRef<Partial<Record<SectionId, HTMLElement | null>>>({})
  const compare = useRef<HeroCompareHandle>(null)
  const comparePos = useMotionValue(50)
  const [event, setEvent] = useState(() => previewEventFor(space, state.brief ? effectiveBrief(state.brief).eventType : null))
  const [setupOn, setSetupOn] = useState(false)
  const events = previewEvents(space)
  // The photo in view: the honesty badge shows only while a set-up preview is on screen.
  const [angle, setAngle] = useState<AngleNumber | null>(null)
  const previewShown = setupOn && event != null && angle != null && Boolean(getAngle(space, angle)?.previews[event])
  const plan = useRef<PlanSheetControls | null>(null)

  // Hero out of view → section tab bar; inline price out of view → sticky booking bar.
  useEffect(() => {
    const root = scroller.current
    if (!root) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.target === heroRef.current) setHeroGone(!e.isIntersecting)
          if (e.target === priceRef.current) setPriceInView(e.isIntersecting)
        }
      },
      { root, threshold: 0, rootMargin: '-90px 0px 0px 0px' },
    )
    if (heroRef.current) io.observe(heroRef.current)
    if (priceRef.current) io.observe(priceRef.current)
    const spy = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (hit) setActive(hit.target.getAttribute('data-section') as SectionId)
      },
      { root, rootMargin: '-110px 0px -55% 0px', threshold: 0 },
    )
    Object.values(sectionRefs.current).forEach((el) => el && spy.observe(el))
    return () => {
      io.disconnect()
      spy.disconnect()
    }
  }, [scroller])

  const scrollToSection = (sid: SectionId) => {
    const root = scroller.current
    const el = sectionRefs.current[sid]
    if (!root || !el) return
    const top = el.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop - 104
    root.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' })
    setActive(sid)
  }

  const back = () => {
    const prev = shell.previousPath(location.pathname)
    if (prev === '/matches' || prev === '/') setNextStackTransition('morph')
    shell.goBack()
  }
  // Web Share where there is one; otherwise copy the link (the laptop frame, desktop browsers) (P1-4).
  const share = async () => {
    const url = window.location.href
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `${space.name} · Masa7a`, text: `${space.name}, ${space.district}, ${space.city} · Masa7a`, url })
        return
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      banner.show({ title: 'Link copied', body: space.name, icon: 'check', duration: 2500 })
    } catch {
      banner.show({ title: 'Sharing isn’t available here', body: 'Copy the address from the browser bar instead', icon: 'bell', duration: 3000 })
    }
  }
  const toggleSaved = () => {
    dispatch({ type: 'toggleShortlist', spaceId: space.id })
    banner.show({
      title: shortlisted ? `Removed · ${space.name}` : `Saved · ${space.name}`,
      body: shortlisted ? undefined : 'Tap to see your saved spaces',
      icon: 'check',
      to: shortlisted ? undefined : '/account/saved',
      action: { label: 'Undo', onPress: () => dispatch({ type: 'toggleShortlist', spaceId: space.id }) },
    })
  }
  const reserve = () => {
    dispatch({ type: 'selectSpace', spaceId: space.id })
    setPlanOpen(true)
  }
  const goBook = () => {
    setPlanOpen(false)
    navigate(`/book/${space.id}`)
  }

  // --- Autopilot -------------------------------------------------------------------------
  useDemoStep('space.preview', async ({ signal }) => {
    scrollToSection('setup')
    await demoWait(700, signal)
    if (signal.aborted) return
    await compare.current?.showSetUp()
    await demoWait(1600, signal)
  })
  useSpaceTourDemo(space)
  useDemoStep('book.start', async ({ signal }) => {
    reserve()
    await demoWait(900, signal)
    if (signal.aborted) return
    const strip = dateStrip(addDays(derived?.today ?? new Date().toISOString().slice(0, 10), 3))
    const hours = derived?.hours ?? space.minHours
    // The first day the space is open, not booked, with a start time that fits its hours.
    const date = strip.find((d) => freeStartTimes(space.id, d, hours).length > 0) ?? strip[0]
    dispatch({ type: 'updateDraft', patch: { date } })
    await demoWait(800, signal)
    if (signal.aborted) return
    const free = freeStartTimes(space.id, date, hours)
    dispatch({ type: 'updateDraft', patch: { startTime: free.includes('16:00') ? '16:00' : (free[0] ?? '16:00'), guests: state.draft?.guests ?? state.brief?.guests ?? 40 } })
    await demoWait(1100, signal)
    if (signal.aborted) return
    plan.current?.submit()
    await demoWait(700, signal)
  })

  const tags = amenityTagsOf(space)
  // The price card and the sticky bar already show the price, so the facts grid does not (P2-4).
  const facts: [string, string][] = [
    ['Size', `${space.sizeSqm} m²`],
    ['Guests', `Up to ${space.capacity}`],
    ['Minimum', `${space.minHours} hours, incl. set-up`],
    ['Setting', space.indoor ? `${space.airConditioned ? 'Indoor, air-conditioned' : 'Indoor'}${space.alsoOutdoor ? ', and outdoor' : ''}` : 'Open air'],
  ]
  const needs: [string, boolean, string?][] = [
    ['Prayer space', space.saudiNeeds.prayerSpace, AMENITY_EMOJI.prayer],
    ["Separate men's and women's areas", space.saudiNeeds.separateAreas],
    ['Women-only option', space.saudiNeeds.womenOnly],
    ['Evening events', space.saudiNeeds.eveningFriendly, AMENITY_EMOJI.evening],
    // Parking moves to the amenity tags (with its spots and levels) when the space has them.
    ...(tags.length ? [] : [[space.parkingSpots > 0 ? `Parking for ${space.parkingSpots}` : 'Street parking only', space.parkingSpots > 0, AMENITY_EMOJI.parking] as [string, boolean, string]]),
  ]
  // "Key facts": the structured amenity tags (IDEAS feature 5) when the space has them. Otherwise
  // amenities that match one of the six standard facts get an emoji tile; the rest stay a list.
  const keyFacts: { label: string; emoji?: string; detail?: string }[] = tags.map((t) => ({ label: t.label, emoji: t.emoji, detail: t.detail }))
  const tagEmoji = new Set(tags.map((t) => t.emoji).filter(Boolean))
  const otherAmenities: string[] = []
  for (const a of space.amenities) {
    const e = amenityEmoji(a)
    if (tags.length) {
      if (!e || !tagEmoji.has(e)) otherAmenities.push(a)
    } else if (e && (KEY_FACT_EMOJI as readonly string[]).includes(e) && !keyFacts.some((k) => k.emoji === e)) keyFacts.push({ label: a, emoji: e })
    else otherAmenities.push(a)
  }
  if (space.indoor && space.airConditioned && !keyFacts.some((k) => k.emoji === AMENITY_EMOJI.ac)) keyFacts.unshift({ label: 'Air-conditioned', emoji: AMENITY_EMOJI.ac })
  if (!tags.length) keyFacts.sort((x, y) => KEY_FACT_EMOJI.indexOf(x.emoji as never) - KEY_FACT_EMOJI.indexOf(y.emoji as never))
  const photoAngles = heroAngles(space)
  const eventWord = b?.eventType ? EVENT_TYPE_LABEL[b.eventType].toLowerCase() : 'event'
  const whyRows = match
    ? [
        ...match.reasons.map((r) => ({ label: r, met: true })),
        ...(match.withinBudget === false ? [{ label: 'Within your budget', met: false, detail: `About ${formatSAR(match.total)} for your booking` }] : []),
      ]
    : []
  const setRef = (sid: SectionId) => (el: HTMLElement | null) => {
    sectionRefs.current[sid] = el
  }

  return (
    <div className="pb-[calc(96px+var(--safe-bottom))]">
      {/* Floating controls over the hero */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between px-3" style={{ paddingTop: 'calc(var(--safe-top) + 6px)' }}>
        <IconButton label="Back" tone="glass" onClick={back} className="pointer-events-auto"><Chevron /></IconButton>
        <div className="pointer-events-auto flex gap-2">
          {events.length > 0 && <SetUpToggle on={setupOn} onToggle={() => compare.current?.toggleSetUp()} />}
          <IconButton label="Share" tone="glass" onClick={share}><ShareIcon /></IconButton>
          <IconButton label={shortlisted ? 'Remove from saved' : 'Save'} tone="glass" aria-pressed={shortlisted} onClick={toggleSaved}>
            <Icon name="heart" fill={shortlisted} size={20} className="text-accent" />
          </IconButton>
        </div>
      </div>

      {/* Section tab bar, slides in once the hero has scrolled away */}
      <AnimatePresence>
        {heroGone && (
          <motion.nav
            aria-label="Sections"
            initial={{ y: '-100%' }}
            animate={{ y: 0 }}
            exit={{ y: '-100%' }}
            transition={spring.smooth}
            className="glass-flat fixed inset-x-0 top-0 z-30 border-b border-line/60"
            style={{ paddingTop: 'var(--safe-top)' }}
          >
            <div className="flex h-[52px] items-center gap-1 px-1.5">
              <IconButton label="Back" onClick={back}><Chevron /></IconButton>
              <div className="flex flex-1 justify-around">
                {sections.map((s) => (
                  <button key={s.id} type="button" onClick={() => scrollToSection(s.id)} aria-current={active === s.id ? 'true' : undefined}
                    className={`focus-ring relative min-h-11 px-2 text-[15px] font-semibold ${active === s.id ? 'text-ink' : 'text-slate'}`}>
                    {s.label}
                    {active === s.id && <motion.span layoutId="space-section-underline" transition={spring.snappy} className="absolute inset-x-2 bottom-1 h-0.5 rounded-full bg-accent" />}
                  </button>
                ))}
              </div>
              <IconButton label={shortlisted ? 'Remove from saved' : 'Save'} aria-pressed={shortlisted} onClick={toggleSaved}>
                <Icon name="heart" fill={shortlisted} size={20} className="text-accent" />
              </IconButton>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

      {/* Hero: photo carousel with the empty / AI set-up compare on each photo (shared-photo morph target).
          #setup-preview is the anchor the tour's "Set-up idea" hotspot scrolls back to. */}
      <div
        ref={(el) => {
          heroRef.current = el
          setRef('setup')(el)
        }}
        id="setup-preview"
        data-section="setup"
      >
        <motion.div layoutId={`space-photo-${space.id}`} transition={spring.smooth} className="relative overflow-hidden bg-deep" style={{ height: 'min(58svh, 116vw)' }}>
          <HeroCompare ref={compare} space={space} event={event} pos={comparePos} on={setupOn} onToggle={setSetupOn} onAngle={setAngle} onPhotos={() => setPhotosOpen(true)} />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-b from-deep/45 to-transparent" aria-hidden="true" />
          <AnimatePresence>
            {previewShown && (
              <motion.div
                key="preview-badge"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.3 }}
                className="pointer-events-none absolute bottom-[64px] left-3"
              >
                <PreviewBadge className="shadow-2" />
              </motion.div>
            )}
          </AnimatePresence>
          <div className="absolute bottom-3 left-3 flex items-center gap-2">
            <button type="button" onClick={() => navigate(`/space/${space.id}/tour`)} className="glass focus-ring pressable inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-semibold text-ink">
              <Globe /> 360°
            </button>
          </div>
        </motion.div>
      </div>

      {/* Title, trust number, price */}
      <div className="px-4 pt-4">
        <p className="label">
          {SPACE_TYPE_LABEL[space.type]} · {space.district} · {space.city}
          {space.isNew && <span className="ms-2 rounded-full bg-accent/12 px-2 py-0.5 text-[12px] font-semibold text-accent">New</span>}
        </p>
        <h1 className="mt-1 font-display text-[28px] font-bold leading-[34px] text-ink">{space.name}</h1>
        {/* Opens the Explore map centred on this space (map view benchmark, entry point 10). The
            external Google Maps link is gone (P1-3): it left the app and needed a network. */}
        <button
          type="button"
          onClick={() => {
            dispatch({ type: 'setExplore', patch: { view: 'map', selectedId: space.id, camera: { ...space.geo, zoom: 13.5 }, detent: 'peek' } })
            navigate('/')
          }}
          className="focus-ring mt-1 inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-accent"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round" />
          </svg>
          Show on the map
        </button>
        <p className="-mt-1.5 text-[13px] text-slate">Exact address comes with your booking</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {space.privacy && <span className="badge bg-sky-tint text-ink">{PRIVACY_LABEL[space.privacy.kind]}</span>}
          {licenceChips(space).map((c) => (
            <span key={c.label} className={c.ok ? 'badge-vetted' : 'badge bg-line/70 text-ink'}>{c.label}</span>
          ))}
        </div>
        {events.length > 1 && (
          // The events the set-up preview can show (moved off the photo row, 6 Dec). A tap picks the
          // event and turns the preview on; the ✦ button on the photo turns it off again.
          <div role="group" aria-label="AI set-up preview: choose the event" className="-mx-4 mt-3 flex items-center gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain px-4 pb-1 [scrollbar-width:none]">
            <span className="shrink-0 text-[13px] text-slate"><span className="ai-tag mr-1.5"><Sparkle /></span>Set-up preview for</span>
            {events.map((e) => (
              <Chip key={e} size="sm" emoji={EVENT_EMOJI[e]} selected={setupOn && event === e} onClick={() => { setEvent(e); if (!setupOn) { comparePos.set(50); setSetupOn(true) } }} className="shrink-0">
                {EVENT_TYPE_LABEL[e]}
              </Chip>
            ))}
          </div>
        )}

        <dl className={`mt-4 grid divide-x divide-line rounded-card border border-line bg-white py-3 text-center ${licensed ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {licensed ? (
            <>
              <div>
                <dt className="sr-only">Rating</dt>
                <dd className="font-display text-[30px] font-bold leading-9 tabular-nums text-ink">{space.sampleRating.toFixed(1)}</dd>
                <dd className="text-[13px] text-slate">★ rating</dd>
              </div>
              <div>
                <dt className="sr-only">Reviews</dt>
                <dd className="font-display text-[30px] font-bold leading-9 tabular-nums text-ink">{space.sampleReviewCount}</dd>
                <dd className="text-[13px] text-slate">reviews</dd>
              </div>
            </>
          ) : (
            // Not open yet, so no rating or reviews (P0-4).
            <div>
              <dt className="sr-only">Status</dt>
              <dd className="font-display text-[30px] font-bold leading-9 text-ink">New</dd>
              <dd className="text-[13px] text-slate">not open for booking yet</dd>
            </div>
          )}
          <div>
            <dt className="sr-only">Guests</dt>
            <dd className="font-display text-[30px] font-bold leading-9 tabular-nums text-ink">{space.capacity}</dd>
            <dd className="text-[13px] text-slate">guests max</dd>
          </div>
        </dl>

        <div ref={priceRef} className="mt-4 rounded-card border border-line bg-white p-4">
          <p className="text-[17px]">
            <span className="font-display text-[24px] font-bold tabular-nums text-ink">{formatSAR(space.pricePerHour)}</span>
            <span className="text-slate"> / hour · {formatSAR(space.pricePerDay)} / day</span>
          </p>
          {space.offPeak && (
            <p className="mt-1 text-[15px] text-slate">
              <strong className="font-semibold tabular-nums text-ink">{formatSAR(space.offPeak.pricePerHour)}</strong> / hour off-peak
              {space.offPeak.hours.map((w) => <span key={w.days.join()}> · <span className="whitespace-nowrap">{daysLabel(w.days)} {w.from}–{w.to}</span></span>)}
            </p>
          )}
          <p className="text-[15px] text-slate">
            Bookable{' '}
            {hoursInSentence(bookableHoursOf(space)).split(' · ').map((part, i) => <span key={part}>{i > 0 && ' · '}<span className="whitespace-nowrap">{part}</span></span>)}
          </p>
          <p className="text-[15px] text-slate">Minimum {space.minHours} hours, including your set-up time</p>
          {match && (
            <p className="mt-2 text-[15px]">For your {eventWord}: <strong className="tabular-nums">{formatSAR(match.total)}</strong> <span className="text-slate">for {match.unit === 'day' ? '1 day' : `${match.quantity} hours`}, incl. service fee</span></p>
          )}
          {licensed ? (
            <button type="button" onClick={reserve} className="btn-primary mt-3 min-h-11 w-full">
              {draft?.date && draft.startTime ? 'Change date and time' : 'Choose date and time'}
            </button>
          ) : (
            <p className="mt-3 rounded-chip bg-accent-tint px-4 py-3 text-[15px]">Booking opens once its municipal licence and Civil Defense approval are checked.</p>
          )}
        </div>

        {owner && (
          // The owner's account (4 Dec): who hosts this space; opens their profile and other spaces.
          // CH-E (5 Dec): ask the host a question before booking (AskSheet); nothing is held or paid.
          <div className="mt-3 rounded-card border border-line bg-white">
          <Link to={`/owners/${owner.id}`} className="focus-ring pressable flex items-center gap-3 rounded-card p-3 pr-4">
            <Avatar seed={owner.id} gender={owner.gender} name={owner.name} size={52} />
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-slate">Hosted by</span>
              <span className="block truncate text-[17px] font-semibold text-ink">{owner.name}</span>
              <span className="block truncate text-[13px] text-slate">
                Owner since {owner.since}
                {owner.spaceIds.length > 1 ? ` · ${owner.spaceIds.length} spaces` : ''}
              </span>
              <span className="block truncate text-[13px] font-semibold text-ink">{owner.responds}</span>
            </span>
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className="shrink-0 text-slate"><path d="M7.5 4.5L13 10l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </Link>
          <div className="px-3 pb-3">
            <Button variant="secondary" block onClick={() => ask.open({ kind: 'host', spaceId: space.id })}>
              <Emoji char={ACCESS_EMOJI.message} />
              Ask {firstName(owner)} a question
            </Button>
            <p className="mt-2 text-[14px] leading-5 text-slate">Free to ask. Nothing is booked or paid until you send a request.</p>
          </div>
          {ask.sheet}
          </div>
        )}

        {match && (
          <section className="mt-6" aria-label={`Why it fits your ${eventWord}`}>
            <div className="flex items-center justify-between gap-3">
              <AiTag><span className="text-[17px] font-semibold">Why it fits your {eventWord}</span></AiTag>
              <button type="button" onClick={() => setWhyOpen(true)} className="focus-ring min-h-11 rounded-full px-3 font-semibold text-accent">Why?</button>
            </div>
            <ul className="mt-2 space-y-1.5">
              {match.reasons.slice(0, 3).map((r) => (
                <li key={r} className="flex gap-2 text-[15px]"><span aria-hidden className="text-accent">✓</span>{r}</li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* Details */}
      <Section id="details" refFn={setRef('details')} eyebrow={<span className="label">Details</span>} title="The space">
        <p className="text-[17px] leading-[26px]">{space.summary}</p>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-card border border-line bg-white p-4">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="label !text-[11px]">{label}</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {/* Rentable hours and Private or Shared (IDEAS features 1 and 4) */}
        <h3 className="mt-6 font-body text-[17px] font-semibold">When you can book</h3>
        <ul className="mt-2 divide-y divide-line rounded-card border border-line bg-white px-4" aria-label="Bookable hours">
          {bookableHoursOf(space).map((w) => (
            <li key={w.days.join()} className="flex items-baseline justify-between gap-3 py-2.5 text-[16px]">
              <span>{daysLabel(w.days)}</span>
              <span className="font-semibold tabular-nums">{w.from}–{w.to}</span>
            </li>
          ))}
          {space.offPeak?.hours.map((w) => (
            <li key={`off-${w.days.join()}`} className="flex items-center justify-between gap-3 py-2.5 text-[16px]">
              <span>
                Off-peak
                <span className="block text-[14px] text-slate">{daysLabel(w.days)} {w.from}–{w.to}</span>
              </span>
              <span className="whitespace-nowrap font-semibold tabular-nums">{formatSAR(space.offPeak!.pricePerHour)} / hour</span>
            </li>
          ))}
        </ul>
        {space.privacy && (
          <p className="mt-2 text-[15px]">
            <span className="font-semibold">{PRIVACY_LABEL[space.privacy.kind]}.</span> <span className="text-slate">{space.privacy.note}.</span>
          </p>
        )}
        <h3 className="mt-6 font-body text-[17px] font-semibold">Event needs</h3>
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Event needs">
          {needs.map(([label, ok, emoji]) => (
            <li key={label} className={ok ? 'badge-vetted !normal-case !tracking-normal !text-[14px]' : 'badge bg-line/60 !normal-case !tracking-normal !text-[14px] text-slate'}>
              {ok ? <span><Emoji char={emoji} />{label} ✓</span> : <><span className="sr-only">Not available: </span><span aria-hidden="true">✕ </span>{label}</>}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[15px] text-slate">Sound: {space.saudiNeeds.soundCurfew}</p>
        {keyFacts.length > 0 && (
          <>
            <h3 className="mt-6 font-body text-[17px] font-semibold">{tags.length ? 'Amenities' : 'Key facts'}</h3>
            <ul className="mt-2 grid grid-cols-2 gap-2" aria-label={tags.length ? 'Amenities' : 'Key facts'}>
              {keyFacts.map((k) => (
                <li key={k.label} className="flex min-h-12 items-center rounded-[14px] border border-line bg-white px-3 py-2 text-[15px] font-semibold leading-5 text-ink">
                  {k.emoji && <Emoji char={k.emoji} />}
                  <span className="min-w-0">
                    {k.label}
                    {k.detail && <span className="block text-[13px] font-normal text-slate">{k.detail}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        {otherAmenities.length > 0 && (
          <>
            <h3 className="mt-6 font-body text-[17px] font-semibold">{keyFacts.length ? 'Also there' : "What's there"}</h3>
            <ul className="mt-1 divide-y divide-line">
              {otherAmenities.map((a) => <li key={a} className="py-2.5 text-[16px]">{a}</li>)}
            </ul>
          </>
        )}
      </Section>

      {/* Rules */}
      <Section id="rules" refFn={setRef('rules')} eyebrow={<span className="label">Rules</span>} title="House rules and permits">
        {/* Every rule, the permit steps and cancellation open on tap (4 Dec). */}
        <ul className="divide-y divide-line rounded-card border border-line bg-white px-4">
          {getHouseRules(space.capacity).map((r) => (
            <li key={r.id}>
              <Fold title={r.title}>
                <p className="text-[15px] text-slate">{r.detail}</p>
              </Fold>
            </li>
          ))}
        </ul>
        <div className="mt-4 divide-y divide-line rounded-card border border-line bg-white px-4">
          <Fold title="Likely permit steps" titleClassName="text-[17px] font-semibold">
            <ol className="space-y-2">
              {likelyPermitSteps(space, b?.guests ?? draft?.guests ?? null).map((p, k) => (
                <li key={p} className="flex gap-3 text-[15px]"><span className="font-semibold tabular-nums text-slate">{k + 1}</span>{p}</li>
              ))}
            </ol>
            <p className="mt-2 text-[14px] text-slate">{PERMIT_DISCLAIMER}</p>
          </Fold>
          <Fold title="Cancellation" titleClassName="text-[17px] font-semibold">
            <ul className="space-y-1 text-[15px]">
              {CANCELLATION_TERMS.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </Fold>
        </div>
      </Section>

      {/* Reviews: only once the space is licensed and bookable (P0-4) */}
      {licensed && (
      <Section id="reviews" refFn={setRef('reviews')} eyebrow={<span className="label">Reviews</span>} title={`★ ${space.sampleRating.toFixed(1)} · ${space.sampleReviewCount} reviews`}>
        <p className="-mt-2 mb-3 text-[15px] text-slate">The 3 most recent of {space.sampleReviewCount}</p>
        <ul className="space-y-3">
          {reviewsFor(space).map((r) => (
            <li key={r.name} className="rounded-card border border-line bg-white p-4">
              <div className="flex items-center gap-3">
                <Avatar seed={`${space.id}-${r.name}`} gender={r.gender} name={r.name} size={44} kind={r.photo ? 'picture' : 'initials'} />
                <p className="min-w-0 flex-1 text-[15px] leading-5">
                  <span className="block font-semibold">{r.name}</span>
                  <span className="block text-slate">{r.event} · {r.when}</span>
                </p>
                <span className="shrink-0 text-[14px] tracking-[0.05em] text-accent" aria-label={`${r.stars} out of 5 stars`}>{'★'.repeat(r.stars)}</span>
              </div>
              <p className="mt-2 text-[15px]">{r.text}</p>
            </li>
          ))}
        </ul>
      </Section>
      )}

      <Sheet open={photosOpen} onClose={() => setPhotosOpen(false)} title={`All photos (${photoAngles.length})`}>
        <ul className="grid grid-cols-2 gap-2 pb-2">
          {photoAngles.map((n, i) => (
            <li key={n}>
              <button
                type="button"
                onClick={() => {
                  setPhotosOpen(false)
                  compare.current?.goTo(i)
                }}
                aria-label={`Photo ${i + 1} of ${photoAngles.length}`}
                className="focus-ring pressable block aspect-[4/3] w-full overflow-hidden rounded-[14px] bg-deep"
              >
                <SpaceImage space={space} kind="empty" angle={n} lazy compact className="h-full w-full" />
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      <StickyBookBar
        space={space}
        draft={draft}
        derived={derived}
        visible={!priceInView}
        bookable={licensed}
        onReserve={reserve}
        onPrice={() => (derived?.breakdown && draft?.date ? setPriceOpen(true) : reserve())}
      />
      {licensed && <PlanSheet open={planOpen} onClose={() => setPlanOpen(false)} space={space} onDone={goBook} controls={plan} />}
      <PriceSheet open={priceOpen} onClose={() => setPriceOpen(false)} breakdown={derived?.breakdown ?? null} />
      {match && (
        <WhySheet open={whyOpen} onClose={() => setWhyOpen(false)} title="Why this space" summary={`Fits your ${eventWord} on ${whyRows.filter((r) => r.met).length} of ${whyRows.length} points.`} rows={whyRows} />
      )}
    </div>
  )
}

function Section({ id, domId, refFn, eyebrow, title, children }: { id: SectionId; domId?: string; refFn: (el: HTMLElement | null) => void; eyebrow: ReactNode; title: string; children: ReactNode }) {
  // domId: a stable anchor other tracks scroll to (the tour's "Set-up idea" hotspot uses #setup-preview).
  return (
    <section ref={refFn} id={domId} data-section={id} aria-labelledby={`sec-${id}`} className="scroll-mt-[104px] px-4 pt-10">
      {eyebrow}
      <h2 id={`sec-${id}`} className="mt-1 mb-3 font-display text-[24px] font-bold leading-8 text-ink">{title}</h2>
      {children}
    </section>
  )
}

/** Reviewers (with a gender for the avatar); the last one has no picture, as some people don't set one. */
const REVIEWERS: { name: string; gender: Gender }[] = [
  { name: 'Noura A.', gender: 'female' },
  { name: 'Faisal K.', gender: 'male' },
  { name: 'Reem S.', gender: 'female' },
  { name: 'Abdullah M.', gender: 'male' },
  { name: 'Sara H.', gender: 'female' },
  { name: 'Omar B.', gender: 'male' },
]

function reviewsFor(space: Space) {
  const lines = [
    `Easy to set up and the team handled the add-ons. ${space.saudiNeeds.prayerSpace ? 'The prayer space was appreciated.' : 'Plan your own prayer arrangements.'}`,
    `Good size for our group, clean on arrival, and check-out photos were quick.`,
    `The owner answered fast and the check-in was smooth.`,
  ]
  const events = space.bestFor.map((e) => EVENT_TYPE_LABEL[e])
  const start = [...space.id].reduce((n, c) => n + c.charCodeAt(0), 0) % REVIEWERS.length
  return lines.map((text, i) => {
    const who = REVIEWERS[(start + [0, 1, 3][i]) % REVIEWERS.length]
    return { ...who, photo: i < 2, event: events[i % Math.max(1, events.length)] ?? 'Event', text, stars: i === 1 && space.sampleRating < 4.8 ? 4 : 5, when: ['November 2026', 'October 2026', 'September 2026'][i] }
  })
}

function Chevron() {
  return <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M13.5 4.5L7 11l6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
}
function ShareIcon() {
  return <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 13V3M6.5 6.5L10 3l3.5 3.5M5 10v6.5h10V10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
}
function Globe() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="7.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <ellipse cx="10" cy="10" rx="3.2" ry="7.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3 10h14" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}

/**
 * The set-up preview toggle on the photo (Baraa, 6 Dec): a 44 pt circle beside Share and Save with
 * only the ✦ icon. A slowly turning Aurora ring around a soft, still Aurora tint; on, the disc is
 * the full Aurora fill. A tap flips it (rotateY) while the photo changes; its face swaps at the
 * edge-on midpoint. Reduce Motion: no turning ring, no flip.
 */
function SetUpToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const reduced = useReduceMotion()
  const face = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState(on)
  const flipping = useRef(false)
  const latest = useRef(on)
  useEffect(() => {
    latest.current = on
    if (!flipping.current) setShown(on)
  }, [on])

  const press = async () => {
    const next = !latest.current
    onToggle()
    const el = face.current
    if (reduced || !el) return
    flipping.current = true
    await animate(el, { rotateY: [0, 90] }, { duration: 0.16, ease: 'easeIn' })
    setShown(next)
    await animate(el, { rotateY: [-90, 0] }, { duration: 0.24, ease: [0.22, 1, 0.36, 1] })
    flipping.current = false
    setShown(latest.current)
  }

  return (
    <button
      type="button"
      onClick={press}
      aria-pressed={on}
      aria-label={on ? 'Show empty space' : 'Show set-up preview'}
      className="st-btn focus-ring pressable inline-flex size-11 shrink-0 rounded-full"
    >
      <span ref={face} className="st-face" data-on={shown || undefined} aria-hidden="true">
        <span className="st-ring" />
        <span className="st-disc" />
        <Sparkle label={null} size={20} className="st-icon" />
      </span>
    </button>
  )
}
