import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation, useParams } from 'react-router-dom'
import GyroButton from '../../components/tour/GyroButton'
import HotspotSheet from '../../components/tour/HotspotSheet'
import MiniMap from '../../components/tour/MiniMap'
import ModeBar, { type TourMode } from '../../components/tour/ModeBar'
import TourAutoplay from '../../components/tour/TourAutoplay'
import TourViewer from '../../components/tour/TourViewer'
import { endDemoTour, scrollToSetupPreview } from '../../components/tour/tourDemo'
import type { PannellumViewer } from '../../components/tour/pannellum'
import { useReduceMotion } from '../../components/shell/ReduceMotion'
import { usePageChrome } from '../../components/shell/PageChrome'
import { useShell } from '../../components/shell/ShellContext'
import Sheet from '../../components/shell/Sheet'
import IconButton from '../../components/ui/IconButton'
import { getSpace } from '../../data/spaces'
import {
  guidedSteps,
  infoHotspots,
  sceneOf,
  tourForSpace,
  type Tour,
  type TourHotspot,
  type TourScene,
} from '../../data/tours'
import { isAutopilotRunning, onAutopilotInterrupt } from '../../lib/demo/bus'

const Dollhouse = lazy(() => import('../../components/tour/Dollhouse'))

/**
 * /space/:id/tour: the full-screen 360° tour (DECISION-BRIEF §2, top-10 #2). No tab bar, no nav
 * bar: we draw our own Back below var(--safe-top).
 *
 * Look: drag (or move the phone) around linked scenes, tap floor arrows and info dots.
 * Plan: SVG floor plan sheet, "you are here" with a view cone. Tour: guided captions.
 * 3D: example dollhouse in <model-viewer> with AR Quick Look (hero tour only).
 * Every scene carries the tour's honesty line and credit (tourHonesty / tourCredit): the sample
 * spaces' 360s say they are AI-made and the space is fictional.
 */
export default function TourPage() {
  const { id = '' } = useParams()
  const space = getSpace(id)
  const tour = tourForSpace(id)
  usePageChrome({ hideNavBar: true, tabBar: false, footer: false, title: space ? `${space.name} · 360°` : '360° tour' })

  if (!space) return <Navigate to="/" replace />
  if (!tour) return <NoTour spaceName={space.name} />
  return <TourScreen key={tour.id} tour={tour} spaceName={space.name} />
}

function BackButton() {
  const shell = useShell()
  return (
    <IconButton label="Back" tone="glass" onClick={() => shell.goBack()}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </IconButton>
  )
}

function NoTour({ spaceName }: { spaceName: string }) {
  return (
    <div className="absolute inset-0 bg-deep text-paper">
      <div className="absolute left-3" style={{ top: 'calc(var(--safe-top) + 8px)' }}>
        <BackButton />
      </div>
      <div className="grid h-full place-items-center p-8 text-center">
        <div>
          <p className="label !text-mint">360° view</p>
          <h1 className="mt-2 font-display text-[24px] font-semibold text-paper">No 360° view for {spaceName} yet</h1>
          <p className="mt-3 text-[17px] leading-6 opacity-80">The owner can add one after the listing goes live.</p>
        </div>
      </div>
    </div>
  )
}

function TourScreen({ tour, spaceName }: { tour: Tour; spaceName: string }) {
  const reduced = useReduceMotion()
  const shell = useShell()
  const location = useLocation()
  const demoStart = Boolean((location.state as { demo?: boolean } | null)?.demo)

  const [viewer, setViewer] = useState<PannellumViewer | null>(null)
  const [sceneId, setSceneId] = useState(tour.firstScene)
  const [mode, setMode] = useState<TourMode>('look')
  const [guided, setGuided] = useState<{ auto: boolean } | null>(null)
  const [paused, setPaused] = useState(false)
  const [sheetIndex, setSheetIndex] = useState<number | null>(null)

  const scene = sceneOf(tour, sceneId)
  const items = useMemo(() => infoHotspots(tour), [tour])
  const steps = useMemo(() => guidedSteps(tour), [tour])
  const sceneIndex = tour.scenes.findIndex((s) => s.id === sceneId)
  const modes: TourMode[] = ['look', ...(tour.plan ? (['plan'] as const) : []), 'tour', ...(tour.model ? (['3d'] as const) : [])]

  // A slow drift until the first touch makes the photo feel alive. Never under Reduce motion.
  useEffect(() => {
    if (!viewer) return
    try {
      if (reduced || guided) viewer.stopAutoRotate()
      else if (mode === 'look') viewer.startAutoRotate(-1.2)
    } catch {
      /* loading */
    }
  }, [viewer, reduced, guided, mode])

  const stopGuided = useCallback(() => {
    setGuided(null)
    setPaused(false)
    setMode('look')
    endDemoTour()
  }, [])

  // Opened by the autopilot ('space.tour', registered in LookAround): play the guided tour.
  const demoStarted = useRef(false)
  useEffect(() => {
    if (!viewer || !demoStart || demoStarted.current) return
    demoStarted.current = true
    if (isAutopilotRunning()) {
      setGuided({ auto: true })
      setMode('tour')
    }
  }, [viewer, demoStart])
  useEffect(() => onAutopilotInterrupt(() => setGuided((g) => (g?.auto ? null : g))), [])
  // Leaving the screen ends a demo tour, so the autopilot never hangs.
  useEffect(() => () => endDemoTour(), [])

  const loadScene = useCallback(
    (target: string, view?: { pitch: number; yaw: number }) => {
      if (!viewer) return
      try {
        viewer.stopAutoRotate()
        if (target === viewer.getScene()) {
          if (view) viewer.lookAt(view.pitch, view.yaw, viewer.getHfov(), reduced ? false : 900)
        } else if (view) viewer.loadScene(target, view.pitch, view.yaw, viewer.getHfov())
        else viewer.loadScene(target)
      } catch {
        /* still loading */
      }
    },
    [viewer, reduced],
  )

  const onHotspot = useCallback(
    (hotspot: TourHotspot, from: TourScene) => {
      if (hotspot.kind === 'scene' && hotspot.target) {
        loadScene(hotspot.target)
        return
      }
      const i = items.findIndex((it) => it.hotspot.id === hotspot.id && it.scene.id === from.id)
      if (i < 0) return
      setSheetIndex(i)
      // Bring the hotspot into the upper part of the screen, above the sheet.
      loadScene(from.id, { pitch: hotspot.pitch - 14, yaw: hotspot.yaw })
    },
    [items, loadScene],
  )

  const pageTo = (i: number) => {
    setSheetIndex(i)
    const it = items[i]
    // Bring the hotspot into the upper part of the screen, above the sheet.
    loadScene(it.scene.id, { pitch: it.hotspot.pitch - 14, yaw: it.hotspot.yaw })
  }

  const chooseMode = (m: TourMode) => {
    if (m === 'tour') {
      setSheetIndex(null)
      setPaused(false)
      setGuided({ auto: false })
      setMode('tour')
      return
    }
    if (guided) {
      setGuided(null)
      endDemoTour()
    }
    setMode(m)
  }

  const openSetup = () => {
    setSheetIndex(null)
    shell.goBack()
    scrollToSetupPreview(reduced)
  }

  const showChrome = mode !== '3d'

  return (
    <div className="absolute inset-0 overflow-hidden bg-deep" aria-label={`360° tour, ${spaceName}`}>
      <TourViewer
        tour={tour}
        initialScene={tour.firstScene}
        reduced={reduced}
        onReady={setViewer}
        onSceneChange={setSceneId}
        onHotspot={onHotspot}
        onInteract={() => guided && !guided.auto && setPaused(true)}
      />
      <p className="sr-only" aria-live="polite">
        {scene.alt}
      </p>

      {/* Shades keep the text readable over bright photos. */}
      <div className="tour-shade-top pointer-events-none absolute inset-x-0 top-0 h-40" aria-hidden="true" />
      <div className="tour-shade-bottom pointer-events-none absolute inset-x-0 bottom-0 h-48" aria-hidden="true" />

      {/* Top bar: Back · scene title with the honesty line */}
      <header className="absolute inset-x-3 z-30 flex items-start gap-2" style={{ top: 'calc(var(--safe-top) + 6px)' }}>
        <BackButton />
        <div className="tour-scrim flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-2xl px-3 py-1.5 text-center">
          <h1 className="truncate font-display text-[17px] font-semibold leading-6 text-paper">
            {mode === '3d' ? `${tour.title} in 3D` : scene.title}
            {tour.scenes.length > 1 && mode !== '3d' && (
              <span className="ml-1.5 text-[13px] font-medium opacity-75">
                {sceneIndex + 1} of {tour.scenes.length}
              </span>
            )}
          </h1>
        </div>
        <div className="w-11 shrink-0" aria-hidden="true" />
      </header>

      {/* Mini-map, top right (tours with a plan) */}
      {showChrome && tour.plan && mode !== 'plan' && (
        <div className="absolute right-3 z-20" style={{ top: 'calc(var(--safe-top) + 74px)' }}>
          <MiniMap tour={tour} sceneId={sceneId} viewer={viewer} variant="compact" onOpen={() => chooseMode('plan')} />
        </div>
      )}

      {/* Guided tour overlay */}
      {mode === 'tour' && guided && (
        <TourAutoplay
          key={`${tour.id}-${guided.auto}`}
          viewer={viewer}
          steps={steps}
          reduced={reduced}
          auto={guided.auto}
          paused={paused}
          onPausedChange={setPaused}
          onFinish={stopGuided}
        />
      )}

      {/* Gyro, bottom left above the mode bar */}
      {showChrome && !guided && (
        <div className="absolute left-3 z-20" style={{ bottom: 'calc(max(var(--safe-bottom), 12px) + 86px)' }}>
          <GyroButton viewer={viewer} onStart={() => viewer?.stopAutoRotate()} />
        </div>
      )}

      {/* 3D dollhouse (P2) */}
      {mode === '3d' && tour.model && (
        <div className="absolute inset-0 z-10">
          <Suspense fallback={<div className="grid h-full place-items-center text-paper">Loading the 3D view…</div>}>
            <Dollhouse
              model={tour.model}
              tour={tour}
              reduced={reduced}
              onPickRoom={(sid) => {
                setMode('look')
                loadScene(sid)
              }}
            />
          </Suspense>
        </div>
      )}

      {/* Bottom: mode bar (the credit and honesty lines were removed on 4 Dec; the Example badge was removed the same day) */}
      <div className="absolute inset-x-0 bottom-0 z-30 px-3" style={{ paddingBottom: 'max(var(--safe-bottom), 12px)' }}>
        <ModeBar mode={mode} modes={modes} onMode={chooseMode} />
      </div>

      {/* Plan sheet */}
      {tour.plan && (
        <Sheet
          open={mode === 'plan'}
          onClose={() => setMode('look')}
          title={tour.honesty ? 'Map of the 360° spots' : 'Floor plan'}
        >
          <MiniMap
            tour={tour}
            sceneId={sceneId}
            viewer={viewer}
            variant="full"
            onPickRoom={(sid) => {
              loadScene(sid)
              setMode('look')
            }}
          />
        </Sheet>
      )}

      <HotspotSheet
        open={sheetIndex !== null}
        onClose={() => setSheetIndex(null)}
        items={items}
        index={sheetIndex ?? 0}
        onIndex={pageTo}
        onOpenSetup={openSetup}
        reduced={reduced}
      />
    </div>
  )
}
