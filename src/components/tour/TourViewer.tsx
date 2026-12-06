import { useEffect, useRef, useState } from 'react'
import { spotNumber, type Tour, type TourHotspot, type TourScene } from '../../data/tours'
import { spreadHotspots } from '../../lib/hotspotLayout'
import { defaultHfov, loadPannellum, type PannellumViewer } from './pannellum'
import './tour.css'
import { SPARKLE_SVG } from '../ai/Sparkle'

/**
 * The multi-scene 360° viewer: Pannellum 2.5.7 wrapped in React.
 * - Scene links are floor arrows, info hotspots are labelled dots, the AI hotspot carries the AI tag.
 *   Every hotspot is a real <button> with a text label (VoiceOver reads it; 44 px touch target).
 * - We load scenes ourselves (onHotspot → loadScene), so React state and the viewer stay in step.
 * - Never sets orientationOnByDefault: the gyro starts only from GyroButton, inside a tap.
 * - `?hotspots=debug` in the URL turns on Pannellum's hotSpotDebug (logs pitch/yaw on click).
 */
export interface TourViewerProps {
  tour: Tour
  /** Scene to open first. Later scene changes go through the viewer (loadScene). */
  initialScene: string
  reduced: boolean
  onReady: (viewer: PannellumViewer) => void
  onSceneChange: (sceneId: string) => void
  onHotspot: (hotspot: TourHotspot, scene: TourScene) => void
  /** A real drag or pinch on the panorama (stops the guided tour). */
  onInteract: () => void
  className?: string
}

const isDebug = () => /[?&]hotspots=debug\b/.test(window.location.search + window.location.hash)

/** Builds the DOM of one hotspot (Pannellum calls this; plain DOM, not React). */
function renderHotspot(div: HTMLElement, hotspot: TourHotspot, onPress: () => void, spot?: number) {
  div.classList.add('tour-hs', `tour-hs-${hotspot.kind}`)
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'tour-hs-btn focus-ring'
  if (hotspot.kind === 'scene') {
    // The spot's number, as on the map; the name is on the map's list, not on the photo (4 Dec).
    btn.setAttribute('aria-label', `Go to spot ${spot ?? ''}, ${hotspot.label}`)
    btn.innerHTML = `<span class="tour-hs-ring" aria-hidden="true"><span class="tour-hs-num">${spot ?? ''}</span></span>`
  } else if (hotspot.kind === 'ai') {
    btn.setAttribute('aria-label', `${hotspot.label}, AI`)
    btn.innerHTML = `<span class="tour-hs-dot tour-hs-dot-ai" aria-hidden="true"><span class="ai-tag">${SPARKLE_SVG}</span></span>`
  } else {
    btn.setAttribute('aria-label', `${hotspot.label}, more info`)
    btn.innerHTML =
      '<span class="tour-hs-dot" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24"><circle cx="12" cy="7" r="1.6" fill="currentColor"/><path d="M12 11v7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></span>'
  }
  if (hotspot.kind !== 'scene') {
    const label = document.createElement('span')
    label.className = 'tour-hs-label'
    label.textContent = hotspot.label
    label.setAttribute('aria-hidden', 'true')
    btn.appendChild(label)
  }
  // Keep a press on the button from starting a drag of the panorama.
  const stop = (e: Event) => e.stopPropagation()
  btn.addEventListener('mousedown', stop)
  btn.addEventListener('touchstart', stop, { passive: true })
  btn.addEventListener('pointerdown', stop)
  btn.addEventListener('click', (e) => {
    e.stopPropagation()
    onPress()
  })
  div.appendChild(btn)
}

export default function TourViewer({ tour, initialScene, reduced, onReady, onSceneChange, onHotspot, onInteract, className = '' }: TourViewerProps) {
  const holder = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  // Latest callbacks, so the viewer is built once per tour.
  const cb = useRef({ onReady, onSceneChange, onHotspot, onInteract })
  cb.current = { onReady, onSceneChange, onHotspot, onInteract }
  const reducedAtStart = useRef(reduced)

  useEffect(() => {
    let viewer: PannellumViewer | null = null
    let cancelled = false
    setState('loading')
    loadPannellum()
      .then(() => {
        if (cancelled || !holder.current || !window.pannellum) return
        const hfov = defaultHfov(holder.current)
        const scenes: Record<string, unknown> = {}
        for (const scene of tour.scenes) {
          scenes[scene.id] = {
            type: 'equirectangular',
            panorama: scene.image,
            preview: scene.preview,
            yaw: scene.yaw,
            pitch: scene.pitch,
            hfov,
            // Nudged apart so no two ever overlap on screen (lib/hotspotLayout).
            hotSpots: spreadHotspots(scene.hotspots).map((h) => ({
              id: h.id,
              pitch: h.pitch,
              yaw: h.yaw,
              type: 'info',
              cssClass: 'tour-hs-base',
              createTooltipFunc: (div: HTMLElement) =>
                renderHotspot(div, h, () => cb.current.onHotspot(h, scene), h.target ? spotNumber(tour, h.target) : undefined),
            })),
          }
        }
        viewer = window.pannellum.viewer(holder.current, {
          default: {
            firstScene: initialScene,
            autoLoad: true,
            sceneFadeDuration: reducedAtStart.current ? 150 : 700,
            showControls: false,
            showZoomCtrl: false,
            showFullscreenCtrl: false,
            compass: false,
            mouseZoom: true,
            minHfov: 40,
            maxHfov: 110,
            friction: 0.18,
            hotSpotDebug: isDebug(),
            strings: { loadingLabel: 'Loading the 360° view…' },
          },
          scenes,
        })
        viewer.on('scenechange', (id) => cb.current.onSceneChange(String(id)))
        viewer.on('load', () => setState('ready'))
        viewer.on('error', () => setState('error'))
        viewer.on('mousedown', () => cb.current.onInteract())
        viewer.on('touchstart', () => cb.current.onInteract())
        cb.current.onReady(viewer)
      })
      .catch(() => !cancelled && setState('error'))
    return () => {
      cancelled = true
      viewer?.destroy()
    }
    // The viewer is rebuilt only for another tour; scene changes go through loadScene.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tour.id])

  // Keep the canvas sized to the frame (rotation, the laptop frame, resize).
  useEffect(() => {
    const el = holder.current
    if (!el) return
    const ro = new ResizeObserver(() => window.dispatchEvent(new Event('resize')))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <div className={`relative h-full w-full bg-deep ${className}`}>
      <div ref={holder} className="tour-viewer absolute inset-0" />
      {state === 'error' && (
        <div className="absolute inset-0 grid place-items-center p-8 text-center text-paper">
          <p className="text-[17px]">The 360° view could not load on this device. The photos on the space page show the same space.</p>
        </div>
      )}
    </div>
  )
}
