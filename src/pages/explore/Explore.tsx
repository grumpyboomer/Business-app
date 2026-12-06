import { AnimatePresence, motion } from 'motion/react'
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Sparkle from '../../components/ai/Sparkle'
import { MapDock, MapPreviewCard } from '../../components/discover/map/MapPreviewCard'
import PreviewTeaser from '../../components/discover/PreviewTeaser'
import SpaceCarousel from '../../components/discover/SpaceCarousel'
import { useBanner } from '../../components/shell/Banner'
import { usePageChrome, usePageScroller } from '../../components/shell/PageChrome'
import { useReduceMotion } from '../../components/shell/ReduceMotion'
import { useTheme } from '../../components/ThemeToggle'
import Chip from '../../components/ui/Chip'
import type { EventType } from '../../config/business'
import { EXPLORE_CATEGORIES, exploreCategory, type ExploreCategoryId } from '../../config/exploreCategories'
import { SPACES } from '../../data/spaces'
import type { Space } from '../../data/types'
import { activeFilterCount, NO_FILTERS, passesFilters, subChipsFor } from '../../lib/exploreFilters'
import { isLicensed } from '../../lib/licences'
import { criteriaFor } from '../../lib/match'
import { press, spring } from '../../lib/motion'
import { CATEGORY_EMOJI } from '../../lib/emoji'
import { DEMO_ACCOUNTS } from '../../lib/journey'
import { homeFor } from '../../lib/tabs'
import { useJourney } from '../../state/JourneyContext'
import '../../styles/home.css'
import Icon from '../../components/ui/Icon'

/**
 * Explore (/), the root of the Explore tab (Explore home Option A, 6 Dec): "What's the event?", the
 * AI field (its mic opens the voice request), three category chips (Events, Personal, Production)
 * that filter in place with a second row of occasions, then the spaces with a live map card at
 * their head (a snapshot with live pins) that docks above the tab bar after scroll. Then the AI
 * set-up preview teaser and the owner card. The full map opens from the card or the dock.
 */

// The map (MapLibre and its tiles) loads only when it opens, so the list stays light (spec AC28).
// React.lazy keeps a failed import forever, so leaving the map or "Try again" makes a fresh one (P0-2).
const loadMapView = () => lazy(() => import('../../components/discover/map/ExploreMapView'))
let ExploreMapView = loadMapView()

const FEATURED_IDS = ['rakah-warehouse', 'corniche-rooftop', 'khobar-office-floor', 'beach-villa'] as const


export default function Explore() {
  const { state, dispatch } = useJourney()
  // Kept in the journey, so Back from a space opened on the map returns to the map (spec AC12).
  const view = state.explore.view
  usePageChrome({ footer: view === 'list' })
  const navigate = useNavigate()
  const scroller = usePageScroller()
  // Every space in one list (4–5 Dec, Baraa: "why you don't show all the spaces"): the four with
  // the most to see lead, then the rest. Spaces whose licences are still being checked come last,
  // carry a "Licence being checked" label, and cannot be booked yet.
  const ordered = [
    ...FEATURED_IDS.map((id) => SPACES.find((s) => s.id === id)).filter((s): s is Space => Boolean(s)),
    ...SPACES.filter((s) => !(FEATURED_IDS as readonly string[]).includes(s.id)),
  ]
  // The map's filters apply here too (spec AC17).
  const filters = state.explore.filters
  const fits = state.brief && filters.goodFits ? Object.fromEntries(SPACES.map((s) => [s.id, criteriaFor(s, state.brief!)])) : undefined
  const nFilters = activeFilterCount(filters, Boolean(state.brief))
  // The category chips show their own state; the line under the header counts only the map's filters.
  const nMapFilters = activeFilterCount({ ...filters, category: null, event: filters.category ? null : filters.event }, Boolean(state.brief))
  const reduced = useReduceMotion()
  const [theme] = useTheme()
  const mapTheme = theme === 'dark' ? 'dark' : 'light'
  const all = [...ordered.filter(isLicensed), ...ordered.filter((s) => !isLicensed(s))].filter((s) => passesFilters(s, filters, fits))

  const openSpace = (s: Space) => navigate(`/space/${s.id}`, { state: { morph: true } })
  const showMap = (map: boolean) => {
    scroller.current?.scrollTo({ top: 0 })
    dispatch({ type: 'setExplore', patch: { view: map ? 'map' : 'list' } })
  }
  // The page never scrolls behind the map (map fixes, 5 Dec): a wheel or swipe over the sheet header,
  // the filter chips or the cards would otherwise move the whole map up and show a gap under the sheet.
  // overflow hidden stops wheel, touch and iOS rubber-band; the scroll listener undoes the scrolls the
  // browser still makes for focus and scrollIntoView. Restored when the list comes back.
  useEffect(() => {
    const el = scroller.current
    if (view !== 'map' || !el) return
    const prev = { overflowY: el.style.overflowY, overscroll: el.style.overscrollBehavior }
    el.scrollTop = 0
    el.style.overflowY = 'hidden'
    el.style.overscrollBehavior = 'none'
    const pin = () => {
      if (el.scrollTop !== 0) el.scrollTop = 0
    }
    el.addEventListener('scroll', pin, { passive: true })
    return () => {
      el.removeEventListener('scroll', pin)
      el.style.overflowY = prev.overflowY
      el.style.overscrollBehavior = prev.overscroll
    }
  }, [view, scroller])

  // Filters live on the map (P1-14): open it with the list sheet up and the filter chips on top.
  const openFilters = () => {
    scroller.current?.scrollTo({ top: 0 })
    dispatch({ type: 'setExplore', patch: { view: 'map', detent: 'full', selectedId: null } })
  }

  // One Saved list everywhere (state.shortlist): the heart on each card, the map cards, Matches, the space page.
  const banner = useBanner()
  const saved = state.shortlist
  const toggleSave = (s: Space) => {
    const saving = !saved.includes(s.id)
    dispatch({ type: 'toggleShortlist', spaceId: s.id })
    banner.show({
      title: saving ? `Saved · ${s.name}` : `Removed · ${s.name}`,
      body: saving ? 'Tap to see your saved spaces' : undefined,
      icon: 'check',
      to: saving ? '/account/saved' : undefined,
      action: { label: 'Undo', onPress: () => dispatch({ type: 'toggleShortlist', spaceId: s.id }) },
    })
  }

  // The map dock (map-entry Option A, replaces the floating Map pill): only once the map card has
  // scrolled fully away, and never over the owner card ("List your space") or the footer below it.
  const cardRef = useRef<HTMLDivElement>(null)
  const ownerRef = useRef<HTMLElement>(null)
  const [dock, setDock] = useState(false)
  useEffect(() => {
    const root = scroller.current
    const head = cardRef.current
    const owner = ownerRef.current
    if (!root || !head || !owner || typeof IntersectionObserver === 'undefined') return
    let headAbove = false
    let ownerShown = false
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const top = e.rootBounds?.top ?? 0
          if (e.target === head) headAbove = !e.isIntersecting && e.boundingClientRect.bottom <= top + 1
          // Shown, or already scrolled above (the footer is then on screen).
          if (e.target === owner) ownerShown = e.isIntersecting || e.boundingClientRect.bottom <= top + 1
        }
        setDock(headAbove && !ownerShown)
      },
      { root, threshold: 0 },
    )
    io.observe(head)
    io.observe(owner)
    return () => io.disconnect()
  }, [scroller, view])

  // Prefetch the full map's code when the browser is idle, so the card opens it at once. Silent on failure.
  useEffect(() => {
    if (view !== 'list') return
    const load = () => void import('../../components/discover/map/ExploreMapView').catch(() => {})
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number; cancelIdleCallback?: (id: number) => void }
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(load)
      return () => w.cancelIdleCallback?.(id)
    }
    const t = window.setTimeout(load, 1500)
    return () => window.clearTimeout(t)
  }, [view])

  const [mapTry, setMapTry] = useState(0)
  if (view === 'map') {
    const mapHeight = 'calc(100dvh - var(--safe-top) - var(--nav-h))'
    return (
      <MapLoadBoundary
        key={mapTry}
        height={mapHeight}
        onShowList={() => {
          ExploreMapView = loadMapView()
          showMap(false)
        }}
        onRetry={() => {
          // Online, a reload fetches the current chunks (the usual cause is a stale cache after a
          // redeploy; the browser also remembers a failed import). The journey keeps the map view.
          if (navigator.onLine) return window.location.reload()
          ExploreMapView = loadMapView()
          setMapTry((n) => n + 1)
        }}
      >
        <Suspense fallback={<div className="d-map-water-bg" style={{ height: mapHeight }} />}>
          <ExploreMapView onClose={() => showMap(false)} />
        </Suspense>
      </MapLoadBoundary>
    )
  }

  const pickDoor = (d: ExploreCategoryId) =>
    dispatch({ type: 'setExplore', patch: { filters: { ...filters, category: filters.category === d ? null : d, event: null } } })
  const pickSub = (id: EventType) => dispatch({ type: 'setExplore', patch: { filters: { ...filters, event: filters.event === id ? null : id } } })
  const subs = filters.category ? subChipsFor(filters.category, SPACES) : []

  return (
    <div className="relative">
      {/* Explore top, Option A (Research/Explore home (6 Dec)): no large title or tagline; the logo
          in the nav bar names the app, and screen readers still get one h1. */}
      <h1 className="sr-only">Explore</h1>
      <div className={`flex items-center gap-2 px-4 pt-3 ${state.brief ? "min-h-11" : ""}`}>
        <p className="mr-auto font-display text-[22px] font-semibold leading-7 text-ink">{state.brief ? 'Your event' : 'What’s the event?'}</p>
        {state.brief && (
          <Link to="/matches" className="focus-ring -mr-1 inline-flex min-h-11 items-center rounded-full px-1 text-[15px] font-semibold text-accent">
            Your matches
          </Link>
        )}
      </div>

      {/* The AI field: opens Describe; the mic opens it with the voice request. One AI mark: the tag. */}
      <div className="mt-3 px-4">
        <div className="rounded-full p-[1.5px] shadow-1" style={{ background: 'var(--sr-gradient-aurora)' }}>
          <div className="flex min-h-14 items-center gap-1 rounded-full bg-white pr-1.5">
            <motion.button
              type="button"
              whileTap={press}
              transition={spring.snappy}
              onClick={() => navigate('/find')}
              aria-label={state.brief?.freeText ? `Change your event: ${state.brief.freeText}` : 'Describe your event'}
              className="focus-ring flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-full pl-3 text-left"
            >
              <span className="ai-tag shrink-0" aria-hidden="true">
                <Sparkle label={null} />
              </span>
              <span className={`min-w-0 truncate text-[17px] ${state.brief?.freeText ? 'text-ink' : 'text-slate'}`}>{state.brief?.freeText || 'Describe your event…'}</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={press}
              transition={spring.snappy}
              onClick={() => navigate('/find', { state: { voice: true } })}
              aria-label="Describe your event by voice"
              className="focus-ring grid size-11 shrink-0 place-items-center rounded-full bg-mint-tint text-ink"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
                <path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
              </svg>
            </motion.button>
          </div>
        </div>
      </div>

      {/* Categories (6 Dec, Baraa): exactly three, filtering the list and the map card in place.
          Doors by who the renter is (config/exploreCategories.ts, pilot); an occasion may sit behind two.
          Tap again to clear. The chosen door shows its occasions in a second row. */}
      <div role="group" aria-label="Categories" className="mt-3 grid grid-cols-3 gap-2 px-4">
        {EXPLORE_CATEGORIES.map((w) => (
          <Chip
            key={w.id}
            selected={filters.category === w.id}
            tone="ink"
            emoji={CATEGORY_EMOJI[w.id]}
            onClick={() => pickDoor(w.id)}
            className="min-w-0 justify-center px-2! max-[380px]:text-[14px]!"
          >
            {w.label}
          </Chip>
        ))}
      </div>
      <AnimatePresence initial={false}>
        {subs.length > 0 && (
          <motion.div
            key={filters.category}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            role="group"
            aria-label={`${exploreCategory(filters.category!).label} types`}
            className="mt-2 flex snap-x snap-mandatory scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 [mask-image:linear-gradient(90deg,#000_88%,transparent)] [scrollbar-width:none]"
          >
            {subs.map((s) => (
              <Chip key={s.event} size="sm" selected={filters.event === s.event} onClick={() => pickSub(s.event)} className="shrink-0 snap-start">
                {s.label}
              </Chip>
            ))}
            <span className="w-2 shrink-0" aria-hidden="true" />
          </motion.div>
        )}
      </AnimatePresence>

      <section aria-labelledby="spaces-title" className="mt-3 px-4">
        <div className="flex items-center gap-1">
          <h2 id="spaces-title" className="mr-auto whitespace-nowrap font-display text-[22px] font-semibold leading-7 text-ink">
            Spaces <span className="text-slate">· {all.length}</span>
          </h2>
          {saved.length > 0 && (
            <Link
              to="/account/saved"
              aria-label={`Saved spaces, ${saved.length}`}
              className="focus-ring inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-2 text-[15px] font-semibold text-accent"
            >
              <Icon name="heart" fill size={16} className="text-accent" />
              Saved · {saved.length}
            </Link>
          )}
          <button type="button" onClick={openFilters} className="focus-ring -mr-2 min-h-11 shrink-0 rounded-full px-2 text-[15px] font-semibold text-accent">
            Filters
          </button>
        </div>
        {nMapFilters > 0 && (
          <p className="mt-1 flex items-center gap-2 text-[15px] text-ink">
            <span className="flex-1">
              {nMapFilters === 1 ? '1 filter' : `${nMapFilters} filters`} from the map · {all.length} of {SPACES.length} spaces
            </span>
            <button
              type="button"
              onClick={() => dispatch({ type: 'setExplore', patch: { filters: { ...NO_FILTERS, category: filters.category, event: filters.category ? filters.event : null } } })}
              className="focus-ring -mr-2 min-h-11 rounded-full px-2 font-semibold text-accent"
            >
              Clear
            </button>
          </p>
        )}
        {/* The live map card is the map's entry (map-entry Option A); the dock takes over after scroll. */}
        <div ref={cardRef}>
          <MapPreviewCard spaces={all} filtered={nFilters > 0} theme={mapTheme} reduced={reduced} onOpen={() => showMap(true)} />
        </div>
        <ul className="mt-3 space-y-6">
          {all.map((s, i) => (
            <li key={s.id}>
              <SpaceCarousel space={s} priority={i === 0} onOpen={() => openSpace(s)} saved={saved.includes(s.id)} onToggleSave={() => toggleSave(s)} />
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-8 px-4">
        <PreviewTeaser />
      </div>

      <section ref={ownerRef} aria-labelledby="owner-title" className="mx-4 mt-6 rounded-card bg-deep p-5 text-paper" style={{ backgroundImage: 'var(--sr-bg-mint-glow)' }}>
        <p className="label text-paper/70">For owners</p>
        <h2 id="owner-title" className="mt-1 font-display text-[22px] font-semibold leading-7 text-paper">
          Own an idle shop, hall or rooftop?
        </h2>
        <p className="mt-1 text-[15px] leading-5 text-paper/80">New income from idle space, with no long lease. List for free; Masa7a takes a commission only when you are booked.</p>
        <motion.button
          type="button"
          whileTap={press}
          transition={spring.snappy}
          onClick={() => {
            dispatch({ type: 'setAccount', account: DEMO_ACCOUNTS.owner })
            navigate(homeFor('owner'), { replace: true, state: { tab: true } })
          }}
          className="focus-ring mt-4 inline-flex min-h-11 items-center rounded-full bg-paper px-5 font-semibold text-deep"
        >
          List your space
        </motion.button>
        <p className="mt-2 text-[13px] text-paper/65">Opens the Host / Owner demo</p>
      </section>

      <MapDock spaces={all} shown={dock} theme={mapTheme} reduced={reduced} onOpen={() => showMap(true)} />
    </div>
  )
}
/**
 * If the map's code cannot load (a stale cache after a redeploy, or offline before the precache is
 * complete), the map view alone shows a card with a way back. The shell and tab bar stay (P0-2).
 */
class MapLoadBoundary extends Component<
  { children: ReactNode; height: string; onShowList: () => void; onRetry: () => void },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    if (import.meta.env.DEV) console.debug('[map] map_load_failed', error)
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="d-map-water-bg flex items-center justify-center px-4" style={{ height: this.props.height }}>
        <div role="alert" className="card w-full max-w-[420px] p-5 text-center">
          <p className="font-display text-[20px] font-semibold leading-7 text-ink">The map couldn’t load.</p>
          <p className="mt-1 text-[17px] leading-6 text-slate">Your list is still here.</p>
          <div className="mt-5 flex flex-col gap-2">
            <button type="button" onClick={this.props.onShowList} className="focus-ring pressable min-h-12 w-full rounded-full bg-ink text-[17px] font-semibold text-cloud">
              Show list
            </button>
            <button type="button" onClick={this.props.onRetry} className="focus-ring min-h-12 w-full rounded-full text-[17px] font-semibold text-accent">
              Try again
            </button>
          </div>
        </div>
      </div>
    )
  }
}
