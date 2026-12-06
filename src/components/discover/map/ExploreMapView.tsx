import NumberFlow from '@number-flow/react'
import { animate, motion, useDragControls, useMotionValue, type PanInfo } from 'motion/react'
import { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { EVENT_TYPE_LABEL, type EventType } from '../../../config/business'
import { exploreCategory } from '../../../config/exploreCategories'
import { SPACES } from '../../../data/spaces'
import type { Space } from '../../../data/types'
import { activeFilterCount, GUEST_STEPS, NO_FILTERS, passesFilters, pinState, PRICE_STEPS, type ExploreFilters } from '../../../lib/exploreFilters'
import { boundsOf, driveMinutes, inArea, inBounds, type Bounds, type LngLat } from '../../../lib/geo'
import type { SheetDetent } from '../../../lib/journey'
import { isLicensed } from '../../../lib/licences'
import { criteriaFor, matchSpaces, type Criterion } from '../../../lib/match'
import { flingVelocity, spring } from '../../../lib/motion'
import { formatSAR } from '../../../lib/pricing'
import { useJourney } from '../../../state/JourneyContext'
import { useTheme } from '../../ThemeToggle'
import { useBanner } from '../../shell/Banner'
import SpaceImage from '../../SpaceImage'
import Sheet from '../../shell/Sheet'
import Chip from '../../ui/Chip'
import Icon from '../../ui/Icon'
import { useReduceMotion } from '../../shell/ReduceMotion'
import MapCards from './MapCards'
import type { MapApi } from './MapCanvas'
import OfflineDrawing from './OfflineDrawing'
import PricePin, { pinWidth } from './PricePin'

/** Map filter chips (UI-8 Chip, sm + ink): a shadow lifts them off the streets; they never shrink in the scroll row. */
const MAP_CHIP = 'shrink-0 shadow-1'

/**
 * Explore map (map view benchmark, 5 Dec; spec in Research/Map view benchmark/04-feature-spec.md).
 * A real map (MapLibre + OpenFreeMap, free, no key) with price pins, a card carousel that follows
 * the pins, a list sheet with three heights, filters shared with the Explore list, "near me" with
 * drive times, and match rings when the renter described an event. Offline it falls back to our
 * simplified drawing with the same pins, cards and list.
 */

const MapCanvas = lazy(() => import('./MapCanvas'))

/** Event types the filter offers (the Explore "Start with" set and a few more). */
const EVENTS: EventType[] = ['workshop', 'conference', 'product-launch', 'exhibition', 'birthday-party', 'cafe-quiet-hours', 'eid-gathering', 'shoot', 'company-gathering']

/** Height of the chips row; the map keeps it clear. */
const TOP = 60
/** At "peek" the sheet shows its header and the start of one row. */
const PEEK = 112
const CARDS_H = 136

const track = (name: string, data: Record<string, unknown> = {}) => {
  // Demo analytics (spec §10): console only, nothing is sent.
  if (import.meta.env.DEV) console.debug(`[map] ${name}`, data)
}

type Mode = 'loading' | 'map' | 'drawing'
type FilterSheet = 'event' | 'guests' | 'price' | 'setting' | null

export default function ExploreMapView({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const { state, dispatch } = useJourney()
  const ex = state.explore
  const reduced = useReduceMotion()
  const [theme] = useTheme()
  const api = useRef<MapApi>(null)
  const root = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const [mode, setMode] = useState<Mode>('loading')
  const [bounds, setBounds] = useState<Bounds | null>(null)
  /** With "Search as I move" off, the list stays on the bounds of the last search. */
  const [searched, setSearched] = useState<Bounds | null>(null)
  const [moved, setMoved] = useState(false)
  const [origin, setOrigin] = useState<{ at: LngLat; me: boolean } | null>(null)
  const [banner, setBanner] = useState<string | null>(null)
  const [locateAsk, setLocateAsk] = useState(false)
  const [filterSheet, setFilterSheet] = useState<FilterSheet>(null)
  const appBanner = useBanner()

  const set = useCallback((patch: Partial<typeof ex>) => dispatch({ type: 'setExplore', patch }), [dispatch])
  const filters = ex.filters
  const setFilters = (patch: Partial<ExploreFilters>) => {
    const next = { ...filters, ...patch }
    set({ filters: next })
    const key = Object.keys(patch)[0]
    track('filter_change', { key, value: patch[key as keyof ExploreFilters], count: SPACES.filter((s) => passesFilters(s, next, fits)).length })
  }

  // Match rings only with a brief that asks something (AC27).
  const fits = useMemo<Record<string, Criterion[]> | undefined>(() => {
    if (!state.brief) return undefined
    const all = Object.fromEntries(SPACES.map((s) => [s.id, criteriaFor(s, state.brief!)]))
    return Object.values(all).some((c) => c.some((x) => x.met !== null)) ? all : undefined
  }, [state.brief])

  const filtered = useMemo(() => SPACES.filter((s) => passesFilters(s, filters, fits)), [filters, fits])
  const hidden = useMemo(() => new Set(SPACES.filter((s) => !filtered.includes(s)).map((s) => s.id)), [filtered])

  // List order: best fits first with a brief, then featured, licensed before "soon".
  const order = useMemo(() => {
    const score = (s: Space) => {
      const c = fits?.[s.id]
      return c ? c.filter((x) => x.met).length : 0
    }
    return [...SPACES].sort((a, b) => Number(isLicensed(b)) - Number(isLicensed(a)) || score(b) - score(a) || Number(!!b.featured) - Number(!!a.featured))
  }, [fits])

  const area = ex.searchAsMove ? bounds : (searched ?? bounds)
  const inView = useMemo(() => (mode === 'drawing' || !area ? filtered : filtered.filter((s) => inBounds(s.geo, area))), [filtered, area, mode])
  const list = useMemo(() => order.filter((s) => inView.includes(s)), [order, inView])

  const selected = ex.selectedId ? SPACES.find((s) => s.id === ex.selectedId && !hidden.has(s.id)) ?? null : null
  const cards = selected && !list.includes(selected) ? [selected, ...list] : list
  const priority = useMemo(() => {
    const ids = order.map((s) => s.id)
    return selected ? [selected.id, ...ids.filter((id) => id !== selected.id)] : ids
  }, [order, selected])

  // ---------- Selection ----------
  const select = useCallback(
    (id: string | null) => {
      const prev = state.explore.selectedId
      if (prev === id) return
      if (prev) dispatch({ type: 'markViewed', spaceId: prev })
      set({ selectedId: id })
      if (id) {
        const s = SPACES.find((x) => x.id === id)
        if (s) api.current?.reveal(s.geo, true)
      }
    },
    [dispatch, set, state.explore.selectedId],
  )
  const tapPin = (id: string) => {
    track('pin_tap', { id, state: pinState(SPACES.find((s) => s.id === id)!, { selectedId: ex.selectedId, viewedIds: ex.viewedIds, savedIds: state.shortlist }).kind })
    select(id)
  }
  const swipeTo = useCallback(
    (id: string) => {
      if (id === state.explore.selectedId) return
      track('card_swipe', { from: state.explore.selectedId, to: id })
      select(id)
    },
    [select, state.explore.selectedId],
  )
  const openSpace = (s: Space) => {
    track('card_open', { id: s.id })
    navigate(`/space/${s.id}`, { state: { morph: true } })
  }
  // The app's banner with Undo (ui-core), the same as the Explore list, Matches and the space page.
  const toggleSave = (s: Space) => {
    const saving = !state.shortlist.includes(s.id)
    dispatch({ type: 'toggleShortlist', spaceId: s.id })
    appBanner.show({
      title: saving ? `Saved · ${s.name}` : `Removed · ${s.name}`,
      body: saving ? 'Tap to see your saved spaces' : undefined,
      icon: 'check',
      to: saving ? '/account/saved' : undefined,
      action: { label: 'Undo', onPress: () => dispatch({ type: 'toggleShortlist', spaceId: s.id }) },
    })
  }

  // With a brief, the best match is selected when the map first opens (AC27).
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) return
    opened.current = true
    track('map_open', { from: ex.camera ? 'back' : 'explore' })
    // With a brief, the map opens on good fits with the best one selected (spec step 12).
    if (!ex.camera && state.brief && fits) {
      const best = matchSpaces(state.brief)[0]
      set({ filters: { ...ex.filters, goodFits: true }, ...(best && !ex.selectedId ? { selectedId: best.space.id } : {}) })
    }
  }, [ex.camera, ex.selectedId, ex.filters, fits, set, state.brief])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && select(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [select])

  // ---------- Sheet (peek · half · full), the non-modal list panel (AC22–AC23) ----------
  const [areaH, setAreaH] = useState(600)
  const sheetBox = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = sheetBox.current
    if (!el) return
    const measure = () => setAreaH(el.clientHeight)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const yFor = useCallback((d: SheetDetent) => (d === 'full' ? TOP : d === 'half' ? Math.round(areaH * 0.5) : areaH - PEEK), [areaH])
  const y = useMotionValue(areaH - PEEK)
  const controls = useDragControls()
  const showCards = !!selected
  const sheetTarget = showCards ? areaH + 24 : yFor(ex.detent)
  const firstSnap = useRef(true)
  useEffect(() => {
    if (firstSnap.current || reduced) {
      firstSnap.current = false
      y.set(sheetTarget)
      return
    }
    const a = animate(y, sheetTarget, spring.drag)
    return () => a.stop()
  }, [sheetTarget, reduced, y])
  const setDetent = (d: SheetDetent) => (d === ex.detent ? y.set(yFor(d)) : set({ detent: d }))
  const cycle = () => setDetent(ex.detent === 'peek' ? 'half' : ex.detent === 'half' ? 'full' : 'peek')
  const onDragEnd = (_: unknown, info: PanInfo) => {
    const at = y.get()
    const stops: SheetDetent[] = ['full', 'half', 'peek']
    let d: SheetDetent
    if (info.velocity.y < -flingVelocity) d = at > yFor('half') ? 'half' : 'full'
    else if (info.velocity.y > flingVelocity) d = at < yFor('half') ? 'half' : 'peek'
    else d = stops.reduce((best, s) => (Math.abs(yFor(s) - at) < Math.abs(yFor(best) - at) ? s : best), 'peek' as SheetDetent)
    if (d === ex.detent) animate(y, yFor(d), reduced ? { duration: 0 } : spring.drag)
    else set({ detent: d })
  }

  // The map keeps the chips and the sheet header (or the cards) clear.
  const bottomInset = (showCards ? CARDS_H + 8 : PEEK) + (root.current ? root.current.clientHeight - areaH : 96)

  // The map's own controls (the attribution "i") ride just above the sheet's top edge while it is
  // dragged or snaps, so they never float over it (map fixes, 5 Dec). Above "half" they stay at the
  // half line and the sheet covers them; with the cards they sit above the cards. Set on the root as
  // a CSS variable, outside React, because it changes every frame of a drag.
  useEffect(() => {
    const el = root.current
    if (!el) return
    const place = (at: number) => {
      const bottom = showCards ? bottomInset - 4 : el.clientHeight - Math.max(at, yFor('half')) - 4
      el.style.setProperty('--map-ctrl-bottom', `${Math.max(0, Math.round(bottom))}px`)
    }
    place(y.get())
    return y.on('change', place)
  }, [y, yFor, showCards, bottomInset])

  // ---------- Map events ----------
  const onMoveEnd = useCallback(
    (b: Bounds, camera: { lng: number; lat: number; zoom: number }) => {
      setBounds(b)
      set({ camera })
      if (!state.explore.searchAsMove) setMoved(true)
      track('map_move', { zoom: Math.round(camera.zoom * 10) / 10 })
    },
    [set, state.explore.searchAsMove],
  )
  const onFail = useCallback((reason: string) => {
    track('map_fallback', { reason })
    setMode('drawing')
  }, [])
  const searchArea = () => {
    track('search_area_tap')
    setSearched(bounds)
    setMoved(false)
  }
  const showAll = () => {
    const b = boundsOf(filtered.map((s) => s.geo))
    if (b) api.current?.fitTo(b, true)
    if (!ex.searchAsMove) setSearched(null)
  }

  // ---------- Near me (AC19–AC21) ----------
  const locate = () => {
    if (origin?.me) return api.current?.reveal(origin.at, true, 12)
    if (!origin) return setLocateAsk(true)
    api.current?.reveal(origin.at, true, 11)
  }
  // No location, or one outside the area: no distances and no "you are here" dot, just every space
  // in view. Distances show only from a location the renter shared (map-entry K1–K4, 6 Dec).
  const fallbackTo = (text: string, result: string) => {
    setOrigin(null)
    setBanner(text)
    track('locate', { result })
    const b = boundsOf(filtered.map((s) => s.geo))
    if (b) api.current?.fitTo(b, true)
  }
  const askLocation = () => {
    setLocateAsk(false)
    if (!('geolocation' in navigator)) return fallbackTo('Location is off · showing all spaces', 'fallback')
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const at = { lat: p.coords.latitude, lng: p.coords.longitude }
        if (!inArea(at)) return fallbackTo('You’re outside the Eastern Province · showing all spaces', 'fallback')
        setOrigin({ at, me: true })
        setBanner(null)
        track('locate', { result: 'granted' })
        api.current?.reveal(at, true, 12)
      },
      () => fallbackTo('Location is off · showing all spaces', 'denied'),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 },
    )
  }
  const drive = useMemo(() => (origin?.me ? (s: Space) => driveMinutes(s, origin.at) : null), [origin])

  // ---------- Count and live region (AC25) ----------
  const total = filtered.length
  const count = inView.length
  const emptyByFilter = total === 0
  const heading = emptyByFilter ? 'No spaces match these filters' : count === 0 ? 'No spaces in this area' : null
  const [spoken, setSpoken] = useState('')
  useEffect(() => {
    const t = window.setTimeout(() => setSpoken(heading ?? `${count} ${count === 1 ? 'space' : 'spaces'} in this area`), 2000)
    return () => window.clearTimeout(t)
  }, [count, heading])

  const renderPin = (s: Space, compact = false) => (
    <PricePin space={s} criteria={fits?.[s.id]} state={pinState(s, { selectedId: selected?.id ?? null, viewedIds: ex.viewedIds, savedIds: state.shortlist, fits })} compact={compact} onSelect={tapPin} />
  )
  const widthOf = useCallback(
    (s: Space) => pinWidth(s, pinState(s, { selectedId: null, viewedIds: ex.viewedIds, savedIds: state.shortlist, fits }), Boolean(fits) && isLicensed(s)),
    [ex.viewedIds, state.shortlist, fits],
  )
  const initial = useMemo(
    () => (ex.camera ? { camera: ex.camera } : { bounds: boundsOf(filtered.map((s) => s.geo)) ?? boundsOf(SPACES.map((s) => s.geo))! }),
    // The first frame only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const onReady = useCallback(() => setMode('map'), [])
  const fallback = <OfflineDrawing spaces={SPACES} hidden={hidden} renderPin={(s) => renderPin(s)} onBackgroundTap={() => select(null)} topInset={TOP - 8} />
  const nFilters = activeFilterCount(filters, Boolean(fits))

  return (
    <div
      ref={root}
      className="d-map relative overflow-hidden"
      // Exactly the screen's height under the nav bar: the screen ends at the docked tab bar's top
      // edge (--page-bottom), so the page has nothing to scroll behind the map (map fixes, 5 Dec).
      style={{ height: 'calc(100lvh - var(--safe-top) - var(--nav-h) - var(--page-bottom))' }}
      // overflow: hidden boxes still scroll for focus and scrollIntoView; keep them still.
      onScroll={(e) => {
        if (e.currentTarget.scrollTop) e.currentTarget.scrollTop = 0
      }}
    >
      <a
        href="#map-list"
        onClick={(e) => {
          e.preventDefault()
          select(null)
          set({ detent: 'full' })
          window.setTimeout(() => listRef.current?.querySelector('button')?.focus(), 50)
        }}
        className="focus-ring sr-only z-40 rounded-full bg-white px-4 py-2 font-semibold text-ink focus:not-sr-only focus:absolute focus:left-3 focus:top-3"
      >
        Skip map, go to list
      </a>

      {/* Map, or the drawing when tiles cannot load. Isolated, so pin z-indexes stay under the sheet. */}
      <div className="absolute inset-0 isolate">
        {mode === 'drawing' ? (
          fallback
        ) : (
          <>
            <div className="d-map-water-bg absolute inset-0" aria-hidden="true">
              {mode === 'loading' && <div className="d-map-shimmer absolute inset-0" />}
            </div>
            <CanvasBoundary onError={() => onFail('chunk')}>
              <Suspense fallback={null}>
                <MapCanvas
                  ref={api}
                  spaces={SPACES}
                  hidden={hidden}
                  priority={priority}
                  pinWidth={widthOf}
                  renderPin={renderPin}
                  initial={initial}
                  theme={theme === 'dark' ? 'dark' : 'light'}
                  reduced={reduced}
                  insets={{ top: TOP, bottom: bottomInset }}
                  user={origin?.at ?? null}
                  onMoveEnd={onMoveEnd}
                  onBackgroundTap={() => select(null)}
                  onReady={onReady}
                  onFail={onFail}
                />
              </Suspense>
            </CanvasBoundary>
          </>
        )}
      </div>

      {/* Filters over the map (AC17), with the way back to the list first. A soft fade keeps them readable over streets. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-20 bg-gradient-to-b from-cloud/85 to-transparent" aria-hidden="true" />
      <div className="d-row-x absolute inset-x-0 top-0 z-20 gap-2 px-3 pt-2 pb-2" role="toolbar" aria-label="Map filters">
        {/* Not a toggle: always the solid ink look, so it reads as the way back. */}
        <Chip size="sm" onClick={onClose} aria-label="Back to the list" icon={<Icon name="list" size={16} />} className={`${MAP_CHIP} !border-ink !bg-ink !text-white`}>
          List
        </Chip>
        {fits && (
          <Chip size="sm" tone="ink" className={MAP_CHIP} selected={filters.goodFits} onClick={() => setFilters({ goodFits: !filters.goodFits })}>
            Good fits only
          </Chip>
        )}
        <Chip size="sm" tone="ink" className={MAP_CHIP} selected={filters.event !== null || filters.category !== null} menu onClick={() => setFilterSheet('event')}>
          {filters.event ? EVENT_TYPE_LABEL[filters.event] : filters.category ? exploreCategory(filters.category).label : 'Event type'}
        </Chip>
        <Chip size="sm" tone="ink" className={MAP_CHIP} selected={filters.guests !== null} menu onClick={() => setFilterSheet('guests')}>
          {filters.guests ? `${filters.guests}+ guests` : 'Guests'}
        </Chip>
        <Chip size="sm" tone="ink" className={MAP_CHIP} selected={filters.maxPrice !== null} menu onClick={() => setFilterSheet('price')}>
          {filters.maxPrice ? `Up to ${formatSAR(filters.maxPrice)}` : 'Price'}
        </Chip>
        <Chip size="sm" tone="ink" className={MAP_CHIP} selected={filters.setting !== 'any'} menu onClick={() => setFilterSheet('setting')}>
          {filters.setting === 'indoor' ? 'Indoor' : filters.setting === 'outdoor' ? 'Outdoor' : 'Indoor or outdoor'}
        </Chip>
        <Chip size="sm" tone="ink" className={MAP_CHIP} selected={filters.freeToday} onClick={() => setFilters({ freeToday: !filters.freeToday })}>
          Available today
        </Chip>
        {nFilters > 0 && (
          <Chip size="sm" className={MAP_CHIP} onClick={() => set({ filters: { ...NO_FILTERS, goodFits: false } })} aria-label={`Clear ${nFilters} filters`}>
            Clear · {nFilters}
          </Chip>
        )}
      </div>

      {/* Search this area, banners and the legend (top centre); Locate (right) */}
      <div className={`pointer-events-none absolute inset-x-0 z-10 flex flex-col items-center gap-2 ${mode === 'map' ? 'px-16' : 'px-4'}`} style={{ top: TOP }}>
        {!ex.searchAsMove && moved && mode === 'map' && (
          <button type="button" onClick={searchArea} className="focus-ring pressable pointer-events-auto min-h-11 rounded-full bg-ink px-5 text-[15px] font-semibold text-cloud shadow-2">
            Search this area
          </button>
        )}
        {mode === 'drawing' && <Banner>Offline map · simplified drawing, not to scale</Banner>}
        {banner && <Banner onClose={() => setBanner(null)}>{banner}</Banner>}
      </div>
      {mode === 'map' && (
        <button
          type="button"
          onClick={locate}
          aria-label={origin?.me ? 'Show where you are' : 'Find spaces near you'}
          className="focus-ring pressable absolute right-3 z-10 grid size-11 place-items-center rounded-full bg-white text-ink shadow-2"
          style={{ top: TOP + 4 }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 3L3 10.5l7.5 3 3 7.5L21 3z" fill={origin?.me ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
        </button>
      )}

      {/* Bottom: the list sheet, or the cards when a pin is selected. The map already ends at the tab bar. */}
      <div
        ref={sheetBox}
        className="pointer-events-none absolute inset-x-0 bottom-0 top-0 z-20 overflow-hidden"
        onScroll={(e) => {
          if (e.currentTarget.scrollTop) e.currentTarget.scrollTop = 0
        }}
      >
        <motion.section
          aria-label="Spaces list"
          drag="y"
          dragControls={controls}
          dragListener={false}
          dragConstraints={{ top: TOP, bottom: areaH - PEEK }}
          dragElastic={0.1}
          dragMomentum={false}
          onDragEnd={onDragEnd}
          style={{ y, height: areaH - TOP }}
          aria-hidden={showCards}
          className="pointer-events-auto absolute inset-x-0 top-0 flex flex-col rounded-t-[24px] bg-white shadow-2"
        >
          <div className="shrink-0 touch-none px-4 pt-1.5" onPointerDown={(e) => controls.start(e)}>
            <button
              type="button"
              onClick={cycle}
              aria-label={`List height: ${ex.detent}. Change height`}
              className="focus-ring mx-auto flex h-5 w-16 items-center justify-center rounded-full"
            >
              <span className="block h-[5px] w-9 rounded-full bg-ink/20" />
            </button>
            <div className="flex min-h-12 items-center gap-2">
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-[17px] font-semibold leading-6 text-ink">
                  {heading ?? (
                    <>
                      <NumberFlow value={count} /> {count === 1 ? 'space' : 'spaces'} in this area
                    </>
                  )}
                </h2>
                {/* The pins' legend (spec §6): always here, so it never covers a pin. */}
                {!heading && <p className="text-[13px] leading-4 text-slate">Prices on the map are per hour</p>}
              </div>
              {emptyByFilter ? (
                <SheetButton onClick={() => set({ filters: NO_FILTERS })}>Clear filters</SheetButton>
              ) : count === 0 ? (
                <SheetButton onClick={showAll}>Show all {total} spaces</SheetButton>
              ) : (
                <SheetButton onClick={() => setDetent(ex.detent === 'full' ? 'peek' : 'full')} expanded={ex.detent === 'full'}>
                  {ex.detent === 'full' ? 'Show map' : 'Show list'}
                </SheetButton>
              )}
            </div>
          </div>
          <ul id="map-list" ref={listRef} className="min-h-0 flex-1 divide-y divide-line overflow-y-auto overscroll-contain px-4 pb-6">
            {mode === 'map' && (
              <li className="flex min-h-12 items-center gap-3 py-2">
                <span className="flex-1 text-[15px] text-ink">Search as I move the map</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={ex.searchAsMove}
                  onClick={() => {
                    set({ searchAsMove: !ex.searchAsMove })
                    setSearched(bounds)
                    setMoved(false)
                  }}
                  className={`focus-ring relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors ${ex.searchAsMove ? 'bg-accent' : 'bg-line'}`}
                >
                  <span className={`absolute left-0 top-0.5 size-[27px] rounded-full bg-white shadow-1 transition-transform ${ex.searchAsMove ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
                  <span className="sr-only">Search as I move the map</span>
                </button>
              </li>
            )}
            {list.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => openSpace(s)} className="focus-ring flex w-full items-center gap-3 py-2.5 text-left">
                  <SpaceImage space={s} kind="empty" compact lazy className="size-16 shrink-0 rounded-[12px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink">{s.name}</span>
                    <span className="block truncate text-[14px] text-slate">
                      {s.district}, {s.city} · up to {s.capacity}
                    </span>
                    <span className="block text-[14px] text-ink">
                      {isLicensed(s) ? (
                        <>
                          <span className="font-semibold">{formatSAR(s.pricePerHour)}</span> an hour
                        </>
                      ) : (
                        <span className="text-slate">Coming soon · licence being checked</span>
                      )}
                      {state.shortlist.includes(s.id) && <span className="text-slate"> · saved</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
            {mode === 'map' && (
              <li className="py-3">
                <MapCredits />
              </li>
            )}
          </ul>
        </motion.section>

        {showCards && selected && (
          <div className="pointer-events-auto absolute inset-x-0" style={{ bottom: 8 }}>
            <MapCards
              spaces={cards}
              selectedId={selected.id}
              reduced={reduced}
              savedIds={state.shortlist}
              drive={drive}
              onSelect={swipeTo}
              onOpen={openSpace}
              onToggleSave={toggleSave}
            />
          </div>
        )}
      </div>

      <p className="sr-only" aria-live="polite">
        {spoken}
      </p>

      <Sheet open={locateAsk} onClose={() => setLocateAsk(false)} title="Find spaces near you">
        <p className="text-[17px] leading-6 text-slate">We use your location to show drive times. It stays on this phone.</p>
        <div className="mt-5 space-y-2 pb-2">
          <button type="button" onClick={askLocation} className="focus-ring pressable min-h-12 w-full rounded-full bg-ink text-[17px] font-semibold text-cloud">
            Continue
          </button>
          <button
            type="button"
            onClick={() => {
              setLocateAsk(false)
              track('locate', { result: 'not-now' })
            }}
            className="focus-ring min-h-12 w-full rounded-full text-[17px] font-semibold text-accent"
          >
            Not now
          </button>
        </div>
      </Sheet>

      <FilterOptions
        which={filterSheet}
        filters={filters}
        fits={fits}
        onClose={() => setFilterSheet(null)}
        onPick={(patch) => {
          setFilters(patch)
          setFilterSheet(null)
        }}
      />
    </div>
  )
}

function Banner({ children, onClose, closeLabel = 'Hide' }: { children: ReactNode; onClose?: () => void; closeLabel?: string }) {
  return (
    <p className="pointer-events-auto flex max-w-full items-center gap-1 rounded-full bg-white/95 py-1 pl-3 pr-1 text-[13px] font-semibold text-ink shadow-1 backdrop-blur">
      <span className="min-w-0">{children}</span>
      {onClose ? (
        <button type="button" onClick={onClose} aria-label={closeLabel} className="focus-ring -my-1 grid size-8 shrink-0 place-items-center rounded-full text-slate before:absolute">
          <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </button>
      ) : (
        <span className="pr-2" />
      )}
    </p>
  )
}

/**
 * The full map credit (OpenStreetMap's ODbL asks for it). On the map itself it is folded behind
 * MapLibre's compact "i"; here it is always written out.
 */
export function MapCredits() {
  return (
    <p className="text-[13px] leading-5 text-slate">
      <span className="label mr-1.5 text-[11px]">Map credits</span>
      Map tiles by{' '}
      <a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer" className="focus-ring rounded-sm underline">
        OpenFreeMap
      </a>{' '}
      ©{' '}
      <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener noreferrer" className="focus-ring rounded-sm underline">
        OpenMapTiles
      </a>
      . Map data ©{' '}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="focus-ring rounded-sm underline">
        OpenStreetMap contributors
      </a>
      .
    </p>
  )
}

function SheetButton({ children, onClick, expanded }: { children: ReactNode; onClick: () => void; expanded?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={expanded} className="focus-ring min-h-11 shrink-0 rounded-full px-3 text-[15px] font-semibold text-accent">
      {children}
    </button>
  )
}

/** One filter's choices, each with how many spaces it leaves (AC17). */
function FilterOptions({
  which,
  filters,
  fits,
  onClose,
  onPick,
}: {
  which: FilterSheet
  filters: ExploreFilters
  fits?: Record<string, Criterion[]>
  onClose: () => void
  onPick: (patch: Partial<ExploreFilters>) => void
}) {
  const n = (patch: Partial<ExploreFilters>) => SPACES.filter((s) => passesFilters(s, { ...filters, ...patch }, fits)).length
  const opts: { label: string; patch: Partial<ExploreFilters>; on: boolean }[] =
    which === 'event'
      ? [
          // A pick here replaces the Explore category chip (its door), so the two never contradict.
          { label: 'Any event', patch: { category: null, event: null }, on: filters.event === null && filters.category === null },
          ...EVENTS.map((e) => ({ label: EVENT_TYPE_LABEL[e], patch: { event: e, category: null }, on: filters.event === e })),
        ]
      : which === 'guests'
        ? [{ label: 'Any number', patch: { guests: null }, on: filters.guests === null }, ...GUEST_STEPS.map((g) => ({ label: `${g}+ guests`, patch: { guests: g }, on: filters.guests === g }))]
        : which === 'price'
          ? [{ label: 'Any price', patch: { maxPrice: null }, on: filters.maxPrice === null }, ...PRICE_STEPS.map((p) => ({ label: `Up to ${formatSAR(p)} an hour`, patch: { maxPrice: p }, on: filters.maxPrice === p }))]
          : which === 'setting'
            ? (['any', 'indoor', 'outdoor'] as const).map((v) => ({ label: v === 'any' ? 'Indoor or outdoor' : v === 'indoor' ? 'Indoor' : 'Outdoor (or with outdoor areas)', patch: { setting: v }, on: filters.setting === v }))
            : []
  const title = which === 'event' ? 'Event type' : which === 'guests' ? 'Guests' : which === 'price' ? 'Price per hour' : 'Indoor or outdoor'
  return (
    <Sheet open={which !== null} onClose={onClose} title={title}>
      <ul className="-mx-1 pb-2" role="radiogroup" aria-label={title}>
        {opts.map((o) => {
          const count = n(o.patch)
          return (
            <li key={o.label}>
              <button
                type="button"
                role="radio"
                aria-checked={o.on}
                onClick={() => onPick(o.patch)}
                className={`focus-ring flex min-h-12 w-full items-center gap-3 rounded-[12px] px-3 text-left text-[17px] ${o.on ? 'bg-mint-tint font-semibold text-ink' : 'text-ink'}`}
              >
                <span className="flex-1">{o.label}</span>
                <span className="text-[15px] tabular-nums text-slate">{count}</span>
                <span className={`grid size-6 place-items-center rounded-full border-2 ${o.on ? 'border-ink bg-ink text-cloud' : 'border-line'}`} aria-hidden="true">
                  {o.on && (
                    <svg width="12" height="12" viewBox="0 0 24 24">
                      <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}

/** If the map's code cannot load (offline before it was cached), show the drawing instead. */
class CanvasBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onError()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
