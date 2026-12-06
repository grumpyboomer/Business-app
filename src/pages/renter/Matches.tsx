import { motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useNavigationType } from 'react-router-dom'
import AiTag from '../../components/ai/AiTag'
import WhySheet from '../../components/ai/WhySheet'
import MatchCard from '../../components/discover/MatchCard'
import MatchDeck, { type MatchDeckHandle } from '../../components/discover/MatchDeck'
import MustHaveSheet from '../../components/discover/MustHaveSheet'
import RefineChips, { NO_REFINE, type Refine } from '../../components/discover/RefineChips'
import ThinkingSteps from '../../components/discover/ThinkingSteps'
import { whyFit } from '../../components/discover/whyFit'
import { useBanner } from '../../components/shell/Banner'
import { usePageChrome } from '../../components/shell/PageChrome'
import { useReduceMotion } from '../../components/shell/ReduceMotion'
import Sheet from '../../components/shell/Sheet'
import SpaceImage from '../../components/SpaceImage'
import Button from '../../components/ui/Button'
import { EXAMPLE_SENTENCES } from '../../data/demo'
import { SPACES } from '../../data/spaces'
import { briefChips, briefSummary } from '../../lib/briefChips'
import { demoWait } from '../../lib/demo/bus'
import { useDemoStep } from '../../lib/demo/useDemoStep'
import { EMPTY_BRIEF, type EventBrief } from '../../lib/journey'
import { isLicensed } from '../../lib/licences'
import { effectiveBrief, matchSpaces, matchStats, meetsNeeds, parseBriefExtras, type Match, type NeedFilter } from '../../lib/match'
import { heroShot } from '../../lib/photos'
import { formatSAR } from '../../lib/pricing'
import { useJourney } from '../../state/JourneyContext'
import '../../styles/home.css'
import Icon from '../../components/ui/Icon'

/**
 * Matches (/matches): the real thinking steps, then a paged deck of matches (DECISION-BRIEF §3 b4–b7).
 * Matches are worked out from the brief on every render, never stored. Must-have needs start from
 * the words in the brief ("prayer room", "parking"); refine chips re-rank in place.
 * Autopilot steps: matches.next, matches.open.
 */

/** Brief the thinking steps last ran for, and the card the visitor was on (kept across Back). */
let lastThought: string | null = null
let lastIndex = 0

export default function Matches() {
  usePageChrome({ title: 'Matches', tabBar: false })
  const { state, dispatch } = useJourney()
  const navigate = useNavigate()
  const navType = useNavigationType()
  const reduced = useReduceMotion()
  const brief = state.brief
  const key = brief ? JSON.stringify(brief) : ''

  // Back from a space page (or a refresh) skips the thinking; a new brief plays it; the same brief shows it briefly.
  const [phase, setPhase] = useState<'thinking' | 'results'>(() => (brief && !(navType === 'POP' && lastThought === key) ? 'thinking' : 'results'))
  const repeat = lastThought === key
  const [active, setActive] = useState(() => (lastThought === key ? lastIndex : 0))
  useEffect(() => {
    lastIndex = active
  }, [active])

  const all = useMemo(() => (brief ? matchSpaces(brief) : []), [brief])
  const [needs, setNeeds] = useState<NeedFilter[]>(() => (brief ? parseBriefExtras(brief.freeText).needs : []))
  const [refine, setRefine] = useState<Refine>(NO_REFINE)
  const [updated, setUpdated] = useState<string | null>(null)
  const [mustOpen, setMustOpen] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const [why, setWhy] = useState<Match | null>(null)
  const deck = useRef<MatchDeckHandle>(null)
  const banner = useBanner()

  const allNeeds = useMemo(() => (refine.evening && !needs.includes('eveningFriendly') ? [...needs, 'eveningFriendly' as const] : needs), [needs, refine.evening])
  const narrowed = useMemo(
    () => all.filter((m) => meetsNeeds(m.space, allNeeds)).filter((m) => !refine.onlyKhobar || m.space.city === 'Al Khobar'),
    [all, allNeeds, refine.onlyKhobar],
  )
  const noneFit = narrowed.length === 0 && all.length > 0
  const matches = useMemo(() => {
    const list = noneFit ? all : narrowed
    if (refine.sort === 'cheaper') return [...list].sort((a, b) => a.total - b.total)
    if (refine.sort === 'bigger') return [...list].sort((a, b) => b.space.capacity - a.space.capacity)
    return list
  }, [noneFit, all, narrowed, refine.sort])
  const n = matches.length
  const current = matches[Math.min(active, Math.max(0, n - 1))]
  const eventType = brief ? effectiveBrief(brief).eventType : null

  const afterChange = (text: string) => {
    setActive(0)
    deck.current?.goTo(0)
    setUpdated(text)
  }
  useEffect(() => {
    if (!updated) return
    const t = setTimeout(() => setUpdated(null), 3200)
    return () => clearTimeout(t)
  }, [updated])

  const onRefine = (r: Refine) => {
    setRefine(r)
    const count = all
      .filter((m) => meetsNeeds(m.space, r.evening ? [...new Set([...needs, 'eveningFriendly' as const])] : needs))
      .filter((m) => !r.onlyKhobar || m.space.city === 'Al Khobar').length
    afterChange(count === 0 ? `No space fits that too, so all ${all.length} are shown` : `Updated · ${count} ${count === 1 ? 'match' : 'matches'}`)
  }
  const onNeeds = (ns: NeedFilter[]) => {
    setNeeds(ns)
    setMustOpen(false)
    const count = all.filter((m) => meetsNeeds(m.space, ns)).length
    afterChange(`Updated · ${count} ${count === 1 ? 'match' : 'matches'}`)
  }

  const open = useCallback(
    (m: Match) => {
      dispatch({ type: 'selectSpace', spaceId: m.space.id })
      navigate(`/space/${m.space.id}`, { state: { morph: true } })
    },
    [dispatch, navigate],
  )
  const book = (m: Match) => {
    dispatch({ type: 'selectSpace', spaceId: m.space.id })
    navigate(`/book/${m.space.id}`)
  }
  const thoughtDone = () => {
    lastThought = key
    setPhase('results')
  }

  useDemoStep('matches.next', async ({ signal }) => {
    if (phase === 'thinking') {
      thoughtDone()
      await demoWait(500, signal)
    }
    deck.current?.next()
    await demoWait(1600, signal)
  })
  useDemoStep('matches.open', async ({ signal }) => {
    if (phase === 'thinking') thoughtDone()
    if (active !== 0) {
      deck.current?.goTo(0)
      await demoWait(700, signal)
    }
    if (signal.aborted || !matches[0]) return
    open(matches[0])
    await demoWait(900, signal)
  })

  // ----- States without matches -----------------------------------------------------------
  if (!brief) return <NoBrief onExample={(text) => dispatch({ type: 'setBrief', brief: { ...EMPTY_BRIEF, freeText: text } })} />
  if (all.length === 0) return <NothingFits brief={brief} />

  const stats = matchStats(brief)
  const chips = briefChips(brief).filter((c) => c.value)
  // One Saved list everywhere (state.shortlist; the field keeps its old name).
  const saved = state.shortlist
  const toggleSave = (m: Match) => {
    const saving = !saved.includes(m.space.id)
    dispatch({ type: 'toggleShortlist', spaceId: m.space.id })
    banner.show({
      title: saving ? `Saved · ${m.space.name}` : `Removed · ${m.space.name}`,
      body: saving ? 'Tap to see your saved spaces' : undefined,
      icon: 'check',
      to: saving ? '/account/saved' : undefined,
      action: { label: 'Undo', onPress: () => dispatch({ type: 'toggleShortlist', spaceId: m.space.id }) },
    })
  }
  // Only the asked checks are rows, so the sheet's count equals the card's (P0-6).
  // Must-haves are their own group: listed, but not part of the count.
  const wf = why ? whyFit(why, allNeeds) : null

  return (
    <div className="pb-4">
      {/* Brief bar: one scrolling line, read-only, with Edit. The fade says it scrolls (P2-5). */}
      <div className="flex items-center gap-1 pt-1 pl-4 pr-2">
        <ul aria-label="Your brief" className="d-row-x min-w-0 flex-1 gap-1.5 pr-4 [mask-image:linear-gradient(to_right,#000_calc(100%-20px),transparent)]">
          {chips.map((c) => (
            <li key={c.key} className="inline-flex h-8 shrink-0 items-center rounded-full bg-mint-tint px-3 text-[14px] font-semibold text-ink">
              {c.value}
            </li>
          ))}
        </ul>
        <Link to="/find" className="focus-ring inline-flex min-h-11 shrink-0 items-center rounded-full px-2 text-[15px] font-semibold text-accent">
          Edit
        </Link>
      </div>

      {phase === 'thinking' ? (
        <ThinkingSteps
          key={key}
          summary={briefSummary(brief)}
          stats={{ ...stats, guests: effectiveBrief(brief).guests }}
          repeat={repeat}
          onDone={thoughtDone}
        />
      ) : (
        <motion.div initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0.15 : 0.32, ease: [0.23, 1, 0.32, 1] }}>
          {noneFit && (
            <p role="status" className="mx-4 mt-2 rounded-chip bg-sky-tint px-3 py-2 text-[15px] text-ink">
              No space has all of these yet, so every match is shown.
            </p>
          )}

          <div className="mt-2">
            <MatchDeck
              ref={deck}
              heading={
                <h1 className="truncate font-display text-[22px] font-semibold leading-7 text-ink">
                  {n === 1 ? '1 space fits' : `${n} spaces fit`}
                </h1>
              }
              toolbar={
          <div className="d-row-x mt-1 gap-2 px-4 [mask-image:linear-gradient(to_right,#000_calc(100%-16px),transparent)]">
            <button
              type="button"
              onClick={() => setMustOpen(true)}
              className={`focus-ring pressable inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-[15px] font-semibold ${needs.length ? 'border-transparent bg-mint text-deep' : 'border-line bg-white text-ink'}`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 6h16M7 12h10M10 18h4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
              Must have{needs.length ? ` (${needs.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setListOpen(true)}
              disabled={saved.length === 0}
              className="focus-ring pressable inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-white px-4 text-[15px] font-semibold text-ink disabled:opacity-50"
            >
              <Icon name="heart" fill={saved.length > 0} size={16} className="text-accent" />
              Saved ({saved.length})
            </button>
            <button
              type="button"
              onClick={() => {
                // The map opens on good fits with the best one selected (map view benchmark).
                dispatch({ type: 'setExplore', patch: { view: 'map', camera: null, selectedId: null, detent: 'peek' } })
                navigate('/')
              }}
              className="focus-ring pressable inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-white px-4 text-[15px] font-semibold text-ink"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round" />
              </svg>
              Map
            </button>
          </div>
              }
              count={n}
              active={Math.min(active, n - 1)}
              onActive={setActive}
              status={current ? `Match ${Math.min(active, n - 1) + 1} of ${n}, ${current.space.name}` : ''}
            >
              {(i) => (
                <MatchCard
                  match={matches[i]}
                  index={i}
                  total={n}
                  active={i === Math.min(active, n - 1)}
                  primary={i === Math.min(active, n - 1)}
                  eventType={eventType}
                  saved={saved.includes(matches[i].space.id)}
                  onOpen={() => open(matches[i])}
                  onWhy={() => setWhy(matches[i])}
                  onSave={() => toggleSave(matches[i])}
                  onBook={() => book(matches[i])}
                />
              )}
            </MatchDeck>
          </div>

          <div className="mt-3 px-4">
            <p className="label">Refine</p>
            <div className="mt-2">
              <RefineChips value={refine} onChange={onRefine} />
            </div>
            <p role="status" aria-live="polite" className="mt-1 min-h-6 text-[15px] font-semibold text-accent">
              {updated ?? ''}
            </p>
            <p className="caption mt-1 text-[14px]">Ranked by how well each space fits what you asked. No paid placements.</p>
            <p className="caption mt-1 text-[14px]">
              <AiTag className="mr-1 align-middle" />
              Rule-based matching. It can be wrong.
            </p>
          </div>
        </motion.div>
      )}

      <MustHaveSheet open={mustOpen} onClose={() => setMustOpen(false)} applied={needs} matches={all} onApply={onNeeds} />

      <WhySheet
        open={why !== null}
        onClose={() => setWhy(null)}
        title={why ? `Why ${why.space.name} fits` : 'Why this space'}
        summary={wf?.summary}
        rows={wf?.rows ?? []}
        groups={wf?.groups}
        note={
          <>
            {wf && wf.also.length > 0 && <span className="block text-[15px] leading-5 text-ink">Also: {wf.also.join(' · ')}</span>}
            <span className={`block ${wf && wf.also.length ? 'mt-2' : ''}`}>
              Matching is rule-based: it scores guests, event type, city and budget. It can be wrong.
            </span>
          </>
        }
      />

      <Sheet open={listOpen} onClose={() => setListOpen(false)} title={`Saved (${saved.length})`}>
        <ul className="divide-y divide-line">
          {saved.map((id) => {
            const s = SPACES.find((x) => x.id === id)
            if (!s) return null
            const m = all.find((x) => x.space.id === id)
            return (
              <li key={id} className="flex items-center gap-3 py-3">
                <SpaceImage space={s} kind="empty" angle={heroShot(s, eventType).angle} compact className="size-14 shrink-0 rounded-[12px]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">{s.name}</p>
                  <p className="text-[14px] text-slate">
                    {s.city}
                    {m ? ` · ${formatSAR(m.total)}` : ''}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setListOpen(false)
                    navigate(`/space/${id}`)
                  }}
                  className="text-accent"
                >
                  Open
                </Button>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'toggleShortlist', spaceId: id })}
                  aria-label={`Remove ${s.name} from saved`}
                  className="focus-ring grid size-11 place-items-center rounded-full text-slate"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                </button>
              </li>
            )
          })}
        </ul>
        <Link
          to="/account/saved"
          onClick={() => setListOpen(false)}
          className="focus-ring mt-1 inline-flex min-h-11 items-center rounded-full text-[15px] font-semibold text-accent"
        >
          See all saved
        </Link>
        {saved.length > 0 && typeof navigator !== 'undefined' && 'share' in navigator && (
          <Button
            variant="secondary"
            block
            className="mt-2"
            onClick={() => {
              const names = saved.map((id) => SPACES.find((s) => s.id === id)?.name).filter(Boolean)
              navigator.share({ title: 'My saved Masa7a spaces', text: `My saved Masa7a spaces: ${names.join(', ')}` }).catch(() => {})
            }}
          >
            Share saved spaces
          </Button>
        )}
        <p className="caption mt-3">Planning together? Share the list with your group.</p>
        <div className="h-2" aria-hidden="true" />
      </Sheet>
    </div>
  )
}

function NoBrief({ onExample }: { onExample: (text: string) => void }) {
  return (
    <section className="px-4 pt-6">
      <h1 className="large-title text-ink">Tell us about your event first</h1>
      <p className="mt-2 text-[17px] text-slate">One sentence is enough. Or start from one of these.</p>
      <div className="mt-4 flex flex-col items-start gap-2">
        {EXAMPLE_SENTENCES.map((s) => (
          <button key={s} type="button" onClick={() => onExample(s)} className="focus-ring pressable min-h-11 rounded-full border border-line bg-white px-4 text-left text-[15px] font-medium text-ink">
            {s}
          </button>
        ))}
      </div>
      <Link to="/find" className="btn-primary mt-6 h-[52px] w-full">
        Describe your event
      </Link>
    </section>
  )
}

function NothingFits({ brief }: { brief: EventBrief }) {
  const guests = effectiveBrief(brief).guests
  const largest = SPACES.filter(isLicensed).sort((a, b) => b.capacity - a.capacity)[0]
  return (
    <section className="px-4 pt-6">
      <p className="label">Your brief</p>
      <h1 className="large-title mt-1 text-ink">No space fits yet</h1>
      <p className="mt-2 text-[17px] text-slate">
        {guests !== null ? `No space holds ${guests} guests yet. The largest holds ${largest.capacity}.` : 'None of our spaces fits this brief yet.'}
      </p>
      <div className="mt-6 flex flex-col gap-2">
        <Link to="/find" className="btn-primary h-[52px] w-full">
          Change guests
        </Link>
        <Link to={`/space/${largest.id}`} className="btn-secondary h-[52px] w-full">
          See the largest
        </Link>
      </div>
    </section>
  )
}
