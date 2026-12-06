import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AiTag from '../../components/ai/AiTag'
import OwnerSteps from '../../components/OwnerSteps'
import { BottomBar, chipClass, Group, OwnerPage, Row } from '../../components/owner/OwnerUi'
import { clearListDraft, LIST_STEPS, loadListDraft, ownerTrack, saveListDraft, type ListDraft } from '../../components/owner/ownerStore'
import { usePageChrome, usePageScroller } from '../../components/shell/PageChrome'
import { useReduceMotion } from '../../components/shell/ReduceMotion'
import Sheet from '../../components/shell/Sheet'
import Button from '../../components/ui/Button'
import Stepper from '../../components/ui/Stepper'
import {
  CITIES,
  COMING_LATER_EVENTS,
  COMMISSION_RATE,
  LAUNCH_OFFER_TEXT,
  EVENT_GROUPS,
  EVENT_TYPE_LABEL,
  SPACE_TYPES,
  SPACE_TYPE_LABEL,
  type City,
  type EventType,
  type SpaceType,
} from '../../config/business'
import { SAMPLE_LISTING_PHOTOS } from '../../data/owner'
import { NEW_SPACE_AUTOFILL } from '../../data/ownerDemo'
import { duration, ease } from '../../lib/motion'
import { useJourney } from '../../state/JourneyContext'
import Sparkle from '../../components/ai/Sparkle'

/**
 * Owner step 1 (iPhone): list a space as a short app-style flow, one question per screen, with
 * a pinned Continue. Photos: the camera on the iPhone (`capture`) or the library, with the sample
 * photos as the fallback. Fake: nothing is uploaded; photos stay on this device as previews and
 * only their count is kept.
 *
 * Every answer is saved as a draft while the owner goes (ownerStore `list-draft`), so the nav-bar
 * Back, a tab switch or a refresh resumes at the same question. Consent is never saved.
 */

const MAX_PHOTOS = 8
/** Later, case by case (CLAUDE.md "Launch supply"): shown but not pickable. */
const LATER_TYPES: SpaceType[] = ['farm', 'heritage', 'beach-house']

type Photo = { url: string; name: string; sample: boolean }
const STEP_TITLES = ['What kind of space?', 'Where is it?', 'How big is it?', 'What can it host?', 'Add a few photos', 'Check and send'] as const

const TYPE_GLYPH: Record<SpaceType, string> = {
  warehouse: 'M4 20V9l8-5 8 5v11M8 20v-6h8v6',
  shop: 'M4 9h16l-1-4H5L4 9Zm1 0v11h14V9M10 20v-6h4v6',
  rooftop: 'M3 12h18M6 12V8h12v4M7 12v8M17 12v8M5 20h14',
  cafe: 'M5 9h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9Zm11 1h2a2 2 0 0 1 0 4h-2M8 4v3M11 4v3',
  farm: 'M4 20h16M6 20v-7l4-3 4 3v7M16 20v-9h3v9',
  heritage: 'M4 20h16M5 20V10l7-5 7 5v10M9 20v-5a3 3 0 0 1 6 0v5',
  office: 'M6 20V4h12v16M9 8h2M13 8h2M9 12h2M13 12h2M10 20v-4h4v4',
  'beach-house': 'M3 18c3 0 3-2 6-2s3 2 6 2 3-2 6-2M6 14V9l6-4 6 4v5',
  studio: 'M4 8h4l2-3h4l2 3h4v11H4V8Zm8 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
}

export default function ListSpace() {
  const { state, dispatch } = useJourney()
  const navigate = useNavigate()
  const reduced = useReduceMotion()
  const scroller = usePageScroller()
  // NavBar Back and the edge swipe step back one question (questions 2–6); on question 1 they
  // leave the flow, and the draft is kept. The handler reads the latest step through a ref.
  const stepBack = useRef<() => boolean>(() => false)
  const onBack = useCallback(() => stepBack.current(), [])
  usePageChrome({ tabBar: false, footer: false, onBack })
  const saved = state.listing
  // A half-done draft wins over the sent listing; read once, on mount.
  const [resumed] = useState<ListDraft | null>(() => loadListDraft())
  const start = resumed ?? {
    step: 0,
    name: saved?.name ?? '',
    type: saved?.type ?? null,
    city: saved?.city ?? null,
    district: saved?.district ?? '',
    size: saved?.sizeSqm ?? 300,
    capacity: saved?.capacity ?? 80,
    availableFor: saved?.availableFor ?? [],
    samplePhotos: false,
  }

  const [step, setStep] = useState(start.step)
  const [dir, setDir] = useState(1)
  const [name, setName] = useState(start.name)
  const [type, setType] = useState<SpaceType | null>(start.type)
  const [city, setCity] = useState<City | null>(start.city)
  const [district, setDistrict] = useState(start.district)
  const [size, setSize] = useState(start.size)
  const [capacity, setCapacity] = useState(start.capacity)
  const [availableFor, setAvailableFor] = useState<EventType[]>(start.availableFor)
  const [photos, setPhotos] = useState<Photo[]>(() =>
    start.samplePhotos ? SAMPLE_LISTING_PHOTOS.slice(0, MAX_PHOTOS).map((url, k) => ({ url, name: `Concept photo ${k + 1}`, sample: true })) : [],
  )
  // Consent is never restored: the owner ticks it again before sending.
  const [consent, setConsent] = useState(false)
  const [showResumed, setShowResumed] = useState(resumed !== null)
  const [sheet, setSheet] = useState<'photos' | 'costs' | null>(null)

  // Autosave: every answer and the current question. Nothing is written until the owner changes
  // something (opening the flow and leaving at once leaves no draft behind).
  const submitted = useRef(false)
  const draft: ListDraft = { step, name, type, city, district, size, capacity, availableFor, samplePhotos: photos.some((p) => p.sample) }
  const draftJson = JSON.stringify(draft)
  const firstJson = useRef(draftJson)
  useEffect(() => {
    if (submitted.current) return
    if (!resumed && draftJson === firstJson.current) return
    saveListDraft(JSON.parse(draftJson) as ListDraft)
  }, [draftJson, resumed])
  useEffect(() => {
    if (resumed) ownerTrack('owner_list_draft_resumed', { step: resumed.step + 1 })
  }, [resumed])
  useEffect(() => {
    if (draftJson !== firstJson.current) ownerTrack('owner_list_draft_saved', { step: step + 1 })
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  const startOver = () => {
    clearListDraft()
    firstJson.current = JSON.stringify({ ...draft, step: 0, name: '', type: null, city: null, district: '', size: 300, capacity: 80, availableFor: [], samplePhotos: false })
    setName('')
    setType(null)
    setCity(null)
    setDistrict('')
    setSize(300)
    setCapacity(80)
    setAvailableFor([])
    setPhotos((p) => p.filter((x) => !x.sample))
    setConsent(false)
    setShowResumed(false)
    go(0)
  }

  const camera = useRef<HTMLInputElement>(null)
  const library = useRef<HTMLInputElement>(null)

  // Previews live only in this tab; free them when the screen closes.
  const urls = useRef<string[]>([])
  useEffect(() => {
    urls.current = photos.filter((p) => !p.sample).map((p) => p.url)
  }, [photos])
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const addFiles = (files: FileList | null) => {
    if (!files) return
    const added = [...files].filter((f) => f.type.startsWith('image/')).map((f) => ({ url: URL.createObjectURL(f), name: f.name, sample: false }))
    setPhotos((p) => [...p, ...added].slice(0, MAX_PHOTOS))
  }
  const addSamples = () =>
    setPhotos((p) => [...p.filter((x) => !x.sample), ...SAMPLE_LISTING_PHOTOS.map((url, k) => ({ url, name: `Concept photo ${k + 1}`, sample: true }))].slice(0, MAX_PHOTOS))
  const removePhoto = (url: string) => {
    setPhotos((all) => {
      const gone = all.find((x) => x.url === url)
      if (gone && !gone.sample) URL.revokeObjectURL(url)
      return all.filter((x) => x.url !== url)
    })
  }
  const toggleEvent = (e: EventType) => setAvailableFor((a) => (a.includes(e) ? a.filter((x) => x !== e) : [...a, e]))

  const autofill = () => {
    const e = NEW_SPACE_AUTOFILL
    setName(e.name)
    setType(e.type)
    setCity(e.city)
    setDistrict(e.district)
    setSize(e.sizeSqm)
    setCapacity(e.capacity ?? 80)
    setAvailableFor([...e.availableFor])
    addSamples()
  }

  const canContinue = [type !== null, city !== null, size > 0, availableFor.length > 0, true, consent][step]
  const hint = ['Pick the kind of space.', 'Pick the city.', 'Set the size.', 'Pick at least one kind of event.', '', 'Tick the consent box to send.'][step]

  const go = (to: number) => {
    setDir(to > step ? 1 : -1)
    setStep(to)
    scroller.current?.scrollTo({ top: 0 })
  }
  stepBack.current = () => {
    if (step === 0) return false
    go(step - 1)
    return true
  }
  const submit = () => {
    if (!type || !city || !consent) return
    submitted.current = true
    clearListDraft()
    dispatch({
      type: 'setListing',
      listing: {
        name: name.trim(),
        type,
        city,
        district: district.trim(),
        sizeSqm: size,
        capacity: capacity > 0 ? capacity : null,
        availableFor,
        photoCount: photos.length,
      },
    })
    navigate('/owner/price')
  }

  const panels: ReactNode[] = [
    // 1 · Type
    <div key="type" className="grid grid-cols-2 gap-3 px-4">
      {SPACE_TYPES.map((t) => {
        const later = LATER_TYPES.includes(t)
        const on = type === t
        return (
          <button
            key={t}
            type="button"
            disabled={later}
            aria-pressed={on}
            onClick={() => setType(t)}
            className={`focus-ring pressable flex min-h-[92px] flex-col items-start justify-between rounded-[16px] border-2 p-3 text-left ${on ? 'border-accent bg-accent-tint' : 'border-line bg-white'} disabled:opacity-45`}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" className="text-ink">
              <path d={TYPE_GLYPH[t]} stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="font-semibold text-ink">
              {SPACE_TYPE_LABEL[t]}
              {later && <span className="block text-[13px] font-medium text-slate">Coming later</span>}
            </span>
          </button>
        )
      })}
      <label className="col-span-2 mt-2 block">
        <span className="label">Name it (optional)</span>
        <input className="input mt-2 text-[17px]" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Thuqbah Storage Hall" />
      </label>
    </div>,

    // 2 · Where
    <div key="where" className="px-4">
      <div role="group" aria-label="City" className="flex flex-wrap gap-2">
        {CITIES.map((c) => (
          <button key={c} type="button" aria-pressed={city === c} onClick={() => setCity(c)} className={chipClass(city === c)}>
            {c}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[13px] leading-[18px] text-slate">Launch cities in the Eastern Province. Riyadh and Jeddah later.</p>
      <label className="mt-5 block">
        <span className="label">District</span>
        <input className="input mt-2 text-[17px]" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="e.g. Al Rakah" autoComplete="off" />
      </label>
    </div>,

    // 3 · Size
    <div key="size" className="px-4">
      <Counter label="Size" unit="m²" value={size} step={10} min={10} onChange={setSize} />
      <Counter label="Guests it can hold" unit="guests" value={capacity} step={10} min={10} onChange={setCapacity} />
      <p className="mt-3 text-[13px] leading-[18px] text-slate">Our team checks both on the visit; Civil Defense sets the real limit.</p>
    </div>,

    // 4 · Events
    <div key="events" className="px-4">
      {EVENT_GROUPS.map((g) => (
        <fieldset key={g.label} className="mb-5">
          <legend className="label mb-2">{g.label}</legend>
          <div className="flex flex-wrap gap-2">
            {g.events.map((e) => (
              <button key={e} type="button" aria-pressed={availableFor.includes(e)} onClick={() => toggleEvent(e)} className={chipClass(availableFor.includes(e))}>
                {EVENT_TYPE_LABEL[e]}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <fieldset>
        <legend className="label mb-2">Coming later</legend>
        <div className="flex flex-wrap gap-2">
          {COMING_LATER_EVENTS.map((e) => (
            <span key={e} className={`${chipClass(false)} cursor-default opacity-45`} aria-disabled="true">
              {EVENT_TYPE_LABEL[e]}
            </span>
          ))}
        </div>
      </fieldset>
    </div>,

    // 5 · Photos
    <div key="photos" className="px-4">
      <p className="text-[15px] leading-5 text-slate">
        A few phone photos help us plan the visit. Our team takes the listing photos for free. They stay on this phone; nothing is uploaded.
      </p>
      <ul className="mt-4 grid grid-cols-3 gap-2">
        {photos.map((p, k) => (
          <motion.li key={p.url} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="relative overflow-hidden rounded-[12px]">
            <img src={p.url} alt={p.sample ? `${p.name}, AI-made concept image` : `Your photo ${k + 1}`} className="aspect-square w-full object-cover" />
            {p.sample && <span className="ai-tag absolute bottom-1 left-1" title="AI-made concept image"><Sparkle /></span>}
            <button
              type="button"
              onClick={() => removePhoto(p.url)}
              aria-label={`Remove photo ${k + 1}`}
              className="focus-ring absolute right-1 top-1 grid size-8 place-items-center rounded-full bg-deep/70 text-[18px] leading-none text-paper"
            >
              ×
            </button>
          </motion.li>
        ))}
        {photos.length < MAX_PHOTOS && (
          <li>
            <button
              type="button"
              onClick={() => setSheet('photos')}
              className="focus-ring pressable grid aspect-square w-full place-items-center rounded-[12px] border-2 border-dashed border-line bg-white text-slate"
            >
              <span className="flex flex-col items-center gap-1 text-[14px] font-semibold">
                <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 8h3l2-2h6l2 2h3v11H4V8Z" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round" />
                  <circle cx="12" cy="13" r="3.5" stroke="currentColor" strokeWidth="1.8" fill="none" />
                </svg>
                Add
              </span>
            </button>
          </li>
        )}
      </ul>
      <p className="mt-3 text-[13px] leading-[18px] text-slate">
        {photos.length}/{MAX_PHOTOS} photos. Optional: you can skip this step.
      </p>
      <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; setSheet(null) }} />
      <input ref={library} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; setSheet(null) }} />
    </div>,

    // 6 · Review
    <div key="review">
      <Group title="Your space">
        <Row title={type ? SPACE_TYPE_LABEL[type] : '—'} subtitle={name || 'No name yet'} trailing="Edit" onClick={() => go(0)} />
        <Row title={city ?? '—'} subtitle={district || 'No district'} trailing="Edit" onClick={() => go(1)} />
        <Row title={`${size} m²`} subtitle={`Up to ${capacity} guests`} trailing="Edit" onClick={() => go(2)} />
        <Row title={`${availableFor.length} kinds of event`} subtitle={availableFor.map((e) => EVENT_TYPE_LABEL[e]).join(', ')} trailing="Edit" onClick={() => go(3)} />
        <Row title={`${photos.length} photos`} subtitle={photos.some((p) => p.sample) ? 'Includes AI concept photos' : 'On this phone only'} trailing="Edit" onClick={() => go(4)} />
      </Group>
      <Group title="What it costs you">
        <Row title="Free listing and photos" subtitle={`${Math.round(COMMISSION_RATE * 100)}% commission per booking, nothing else`} onClick={() => setSheet('costs')} />
        <Row title="Launch offer" subtitle={LAUNCH_OFFER_TEXT} chevron={false} />
      </Group>
      <label className="mx-4 mt-6 flex cursor-pointer items-start gap-3 text-[15px] leading-5 text-ink">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="focus-ring mt-0.5 size-6 shrink-0 accent-[var(--c-accent)]" />
        <span>
          I agree that Masa7a processes these details to list and manage my space, under Saudi Arabia’s Personal Data Protection Law (PDPL).{' '}
          <Link to="/privacy" className="font-semibold underline underline-offset-2">
            Privacy notice
          </Link>
        </span>
      </label>
      <p className="mx-4 mt-3 text-[13px] leading-[18px] text-slate">The Masa7a team checks ownership, licences and safety before a space goes live.</p>
    </div>,
  ]

  const last = step === panels.length - 1
  return (
    <>
      <OwnerPage>
        <OwnerSteps step={1} />
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <p className="label tabular-nums">
            Question {step + 1} of {LIST_STEPS}
          </p>
          {step === 0 && (
            <button type="button" onClick={autofill} className="focus-ring min-h-11 rounded-full px-1 text-[15px] font-semibold text-accent underline-offset-4 hover:underline">
              Autofill (demo)
            </button>
          )}
        </div>
        {showResumed && (
          <div role="status" className="mx-4 mt-1 flex items-center justify-between gap-3 rounded-[14px] bg-accent-tint px-4 py-2">
            <p className="text-[15px] leading-5 text-ink">We kept your answers.</p>
            <button type="button" onClick={startOver} className="focus-ring -mr-2 min-h-11 shrink-0 rounded-full px-2 text-[15px] font-semibold text-accent">
              Start over
            </button>
          </div>
        )}
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.section
            key={step}
            custom={dir}
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: dir * 48 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: dir * -48 }}
            transition={{ duration: reduced ? duration.fast : duration.base, ease: ease.out }}
            aria-labelledby="list-step-title"
          >
            <h1 id="list-step-title" className="px-4 pb-4 pt-1 font-display text-[28px] font-bold leading-9 tracking-[-0.01em] text-ink">
              {STEP_TITLES[step]}
            </h1>
            {panels[step]}
          </motion.section>
        </AnimatePresence>
      </OwnerPage>

      <BottomBar note={!canContinue ? hint : step === 4 && photos.length === 0 ? 'No photos yet: our team takes them on the visit.' : undefined}>
        <div className="flex gap-3">
          {step > 0 && (
            <Button variant="secondary" className="h-[52px] px-5" onClick={() => go(step - 1)}>
              Back
            </Button>
          )}
          <Button variant="primary" block className="flex-1" disabled={!canContinue} onClick={() => (last ? submit() : go(step + 1))}>
            {last ? 'Get my suggested price' : step === 4 && photos.length === 0 ? 'Skip for now' : 'Continue'}
          </Button>
        </div>
      </BottomBar>

      <Sheet open={sheet === 'photos'} onClose={() => setSheet(null)} title="Add photos">
        <div className="flex flex-col gap-2 pb-2">
          <Button variant="secondary" block onClick={() => camera.current?.click()}>
            Take a photo
          </Button>
          <Button variant="secondary" block onClick={() => library.current?.click()}>
            Choose from library
          </Button>
          <Button variant="ghost" block className="justify-center" onClick={() => { addSamples(); setSheet(null) }}>
            <AiTag>Use concept photos</AiTag>
          </Button>
          <p className="mt-1 text-[13px] leading-[18px] text-slate">
            The camera opens on an iPhone. Concept photos are <Sparkle /> made images, not photos of your space; our team takes real photos on the visit.
          </p>
        </div>
      </Sheet>

      <Sheet open={sheet === 'costs'} onClose={() => setSheet(null)} title="What it costs you">
        <ul className="divide-y divide-line">
          {[
            ['Listing, vetting and photos', 'Free'],
            ['Commission per booking', `${Math.round(COMMISSION_RATE * 100)}%`],
            ['Renters, set-up and add-ons', 'We handle it'],
          ].map(([k, v]) => (
            <li key={k} className="flex justify-between gap-4 py-3">
              <span className="text-slate">{k}</span>
              <span className="font-semibold text-ink">{v}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[13px] leading-[18px] text-slate">
          Launch offer: {LAUNCH_OFFER_TEXT.charAt(0).toLowerCase() + LAUNCH_OFFER_TEXT.slice(1)}
        </p>
        <p className="mt-2 text-[13px] leading-[18px] text-slate">
          New income from idle space, with no long lease.
        </p>
      </Sheet>
    </>
  )
}

/** Size and guests on the shared Stepper (− value +; VoiceOver and arrow keys adjust it). */
function Counter({ label, unit, value, step, min, onChange }: { label: string; unit: string; value: number; step: number; min: number; onChange: (n: number) => void }) {
  return (
    <div className="card mb-3 p-4">
      <Stepper showLabel label={label} value={value} min={min} max={5000} step={step} format={(v) => `${v} ${unit}`} onChange={onChange} />
    </div>
  )
}
