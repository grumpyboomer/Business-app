import { AnimatePresence } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import AiTag from '../../components/ai/AiTag'
import BriefPicker, { PICK_FIELD, type PickKey, type PickedBrief } from '../../components/discover/BriefPicker'
import Composer from '../../components/discover/Composer'
import LiveChips from '../../components/discover/LiveChips'
import SampleVoice, { SAMPLE_CAPTION } from '../../components/discover/SampleVoice'
import LargeTitle from '../../components/shell/LargeTitle'
import { usePageChrome } from '../../components/shell/PageChrome'
import Sheet from '../../components/shell/Sheet'
import Button from '../../components/ui/Button'
import type { EventType } from '../../config/business'
import { COMPOSER_PLACEHOLDER, EXAMPLE_SENTENCES, SAMPLE_VOICE_SENTENCES } from '../../data/demo'
import { briefChips, foundCount } from '../../lib/briefChips'
import { demoWait } from '../../lib/demo/bus'
import { useDemoStep } from '../../lib/demo/useDemoStep'
import { EMPTY_BRIEF, type EventBrief } from '../../lib/journey'
import { effectiveBrief, nextWeekday, parseBriefExtras } from '../../lib/match'
import { useJourney } from '../../state/JourneyContext'
import '../../styles/home.css'

/**
 * Describe (/find): a composer, not a chat (DECISION-BRIEF §3 b, D §5.1). Live chips appear as
 * the words land (250 ms after the last keystroke); dashed ghost chips ask for what is missing.
 * The mic plays a labelled SAMPLE voice request (no microphone). "Find my spaces" needs at least
 * one detail. Autopilot steps: describe.sample, describe.submit.
 */

const DEBOUNCE_MS = 250
const PICK_ORDER: PickKey[] = ['event', 'guests', 'city', 'budget']
/** Rotates through the sample sentences, one per tap, for the whole visit. */
let sampleTurn = 0

function pickedFrom(b: EventBrief | null): PickedBrief {
  if (!b) return {}
  const p: PickedBrief = {}
  if (b.eventType) p.eventType = b.eventType
  if (b.guests !== null) p.guests = b.guests
  if (b.city) p.city = b.city
  if (b.budgetSAR !== null) p.budgetSAR = b.budgetSAR
  if (b.hours !== null) p.hours = b.hours
  return p
}

export default function DescribeEvent() {
  usePageChrome({ title: 'Describe your event', tabBar: false })
  const { state, dispatch } = useJourney()
  const navigate = useNavigate()
  const location = useLocation()
  const entry = (location.state ?? {}) as { voice?: boolean; event?: EventType }

  const [text, setText] = useState(state.brief?.freeText ?? '')
  const [parsedText, setParsedText] = useState(text)
  const [picked, setPicked] = useState<PickedBrief>(() =>
    entry.event ? { ...pickedFrom(state.brief), eventType: entry.event } : pickedFrom(state.brief),
  )
  const [voice, setVoice] = useState<string | null>(null)
  const [pick, setPick] = useState<PickKey | null>(null)
  const [walk, setWalk] = useState<PickKey[] | null>(null)
  const [howOpen, setHowOpen] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const voiceDone = useRef<(() => void) | null>(null)
  const details = useRef<HTMLElement>(null)
  // On short phones (375 × 667) bring the parsed chips above the sticky button once a sentence is in.
  const showDetails = () => requestAnimationFrame(() => details.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))

  // Parse 250 ms after the last keystroke (the sample voice updates at once, word by word).
  useEffect(() => {
    if (parsedText === text) return
    const t = setTimeout(() => setParsedText(text), DEBOUNCE_MS)
    return () => clearTimeout(t)
  }, [text, parsedText])

  const brief: EventBrief = useMemo(
    () => ({
      ...EMPTY_BRIEF,
      freeText: parsedText,
      eventType: picked.eventType ?? null,
      guests: picked.guests ?? null,
      city: picked.city ?? null,
      budgetSAR: picked.budgetSAR ?? null,
      hours: picked.hours ?? null,
    }),
    [parsedText, picked],
  )
  const chips = useMemo(() => briefChips(brief), [brief])
  const found = foundCount(chips)

  const startVoice = () => {
    const sentence = SAMPLE_VOICE_SENTENCES[sampleTurn++ % SAMPLE_VOICE_SENTENCES.length]
    setPicked({})
    setText('')
    setParsedText('')
    setVoice(sentence)
  }
  useEffect(() => {
    if (entry.voice) startVoice()
    // Only on arrival from Explore's mic button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onVoiceText = (t: string) => {
    setText(t)
    setParsedText(t)
  }
  const endVoice = () => {
    setVoice(null)
    voiceDone.current?.()
    voiceDone.current = null
  }

  const submit = () => {
    if (found === 0) return
    const typed = text.trim()
    const extras = parseBriefExtras(typed)
    dispatch({
      type: 'setBrief',
      brief: {
        ...brief,
        freeText: typed,
        date: extras.weekday ? nextWeekday(extras.weekday, new Date()) : null,
      },
    })
    navigate('/matches')
  }

  const openPick = (key: string) => {
    if (key === 'when') return
    setWalk(null)
    setPick(key as PickKey)
  }
  const stepByStep = () => {
    const missing = PICK_ORDER.filter((k) => !chips.find((c) => c.key === k)?.value)
    const order = missing.length ? missing : PICK_ORDER
    setWalk(order)
    setPick(order[0])
  }
  const applyPick = (patch: PickedBrief) => {
    setPicked((p) => ({ ...p, ...patch }))
    if (walk && pick) {
      const next = walk[walk.indexOf(pick) + 1]
      setPick(next ?? null)
      if (!next) setWalk(null)
    } else {
      setPick(null)
    }
  }
  const clearPick = () => {
    if (!pick) return
    setPicked((p) => {
      const n = { ...p }
      delete n[PICK_FIELD[pick]]
      return n
    })
    setPick(null)
    setWalk(null)
  }

  useDemoStep('describe.sample', async ({ signal }) => {
    await new Promise<void>((resolve) => {
      voiceDone.current = resolve
      signal.addEventListener('abort', () => resolve(), { once: true })
      startVoice()
    })
    await demoWait(500, signal)
  })
  useDemoStep('describe.submit', async ({ signal }) => {
    submit()
    // Let the thinking steps on Matches play out.
    await demoWait(2800, signal)
  })

  const currentChip = pick ? chips.find((c) => c.key === pick) : undefined

  return (
    <div className="flex min-h-[calc(100dvh-var(--safe-top)-var(--nav-h))] flex-col">
      <LargeTitle>Describe your event</LargeTitle>
      <div className="flex-1 px-4">
        <p className="text-[17px] leading-6 text-slate">What it is, how many guests, which city, your budget.</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <AiTag>
            <span className="label">Smart matching</span>
          </AiTag>
          <button type="button" onClick={() => setHowOpen(true)} className="focus-ring -mx-1 min-h-11 rounded-full px-1 text-[15px] font-semibold text-accent">
            How matching works
          </button>
        </div>

        <p className="label mt-3">Try one of these</p>
        <div className="d-row-x -mx-4 mt-2 gap-2 px-4 pb-1">
          {EXAMPLE_SENTENCES.map((s) => (
            <button
              key={s}
              type="button"
              disabled={voice !== null}
              onClick={() => {
                setPicked({})
                setText(s)
                setParsedText(s)
                field.current?.focus({ preventScroll: true })
                showDetails()
              }}
              className="focus-ring pressable min-h-11 shrink-0 rounded-full border border-line bg-white px-4 text-left text-[15px] font-medium text-ink disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>

        <div className="mt-3">
          <Composer
            ref={field}
            value={text}
            onChange={setText}
            onSubmit={submit}
            onMic={startVoice}
            listening={voice !== null}
            placeholder={COMPOSER_PLACEHOLDER}
            canSubmit={found > 0}
          />
        </div>
        {/* Right under the composer, so the chips stay above the sticky button on short phones (P1-7). */}
        <section ref={details} aria-label="Details" className="mt-3 scroll-mb-32">
          <div className="flex items-baseline justify-between">
            <p className="label">We understood</p>
            <button type="button" onClick={stepByStep} className="focus-ring -mr-2 min-h-11 rounded-full px-2 text-[15px] font-semibold text-accent">
              Prefer step by step?
            </button>
          </div>
          <div className="mt-1">
            <LiveChips chips={chips} onPick={openPick} />
          </div>
        </section>
        <AnimatePresence>
          {voice && <SampleVoice key={voice} sentence={voice} onText={onVoiceText} onDone={endVoice} onStop={endVoice} />}
        </AnimatePresence>
        {!voice && (
          <button type="button" onClick={startVoice} className="focus-ring mt-1 flex min-h-11 items-center gap-2 rounded-full text-left text-[15px] font-semibold text-accent">
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
              <path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
            </svg>
            Say it instead
          </button>
        )}
        {!voice && <p className="caption -mt-1 text-[13px] leading-[18px]">{SAMPLE_CAPTION}</p>}
      </div>

      <div className="sticky bottom-0 z-10 mt-6 border-t border-line/70 bg-cloud/90 px-4 pt-3 backdrop-blur-md" style={{ paddingBottom: 'max(var(--safe-bottom), 12px)' }}>
        <p className="caption mb-2 text-center text-[14px]" aria-live="polite">
          {found === 0 ? 'Add what it is or how many guests to start.' : `${found} ${found === 1 ? 'detail' : 'details'} ready · licensed spaces only`}
        </p>
        <Button variant="primary" block haptic onClick={submit} disabled={found === 0 || voice !== null}>
          Find my spaces
        </Button>
      </div>

      <BriefPicker
        pick={pick}
        value={pick ? effectiveBrief(brief)[PICK_FIELD[pick]] : null}
        edited={!!currentChip?.edited}
        step={walk && pick ? `${walk.indexOf(pick) + 1} of ${walk.length}` : undefined}
        onPick={applyPick}
        onClear={clearPick}
        onClose={() => {
          setPick(null)
          setWalk(null)
        }}
      />

      <Sheet open={howOpen} onClose={() => setHowOpen(false)} title="How matching works" accessory={<AiTag />}>
        <ul className="space-y-3 text-[16px] leading-6 text-ink">
          <li>Fixed rules read your sentence: the event, guests, city, budget, hours and words like “prayer room” or “parking”. No chatbot.</li>
          <li>Only licensed spaces are checked (municipal licence and Civil Defense).</li>
          <li>Each space is scored on guests, event type, city and budget. The ring on each match shows which of the four it meets.</li>
          <li>Ranked by fit. No paid placements.</li>
        </ul>
        <p className="caption mt-4">Matching is rule-based and can be wrong. The Masa7a team confirms every booking and any permit steps.</p>
        <div className="h-3" aria-hidden="true" />
      </Sheet>
    </div>
  )
}

