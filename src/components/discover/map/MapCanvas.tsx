import { AttributionControl, Map as MlMapClass, Marker as MlMarker, setWorkerUrl, type Map as MlMap, type Marker } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { createPortal } from 'react-dom'
import type { Space } from '../../../data/types'
import type { Bounds, LngLat } from '../../../lib/geo'
import type { MapCamera } from '../../../lib/journey'

/**
 * The real map (map view benchmark, spec AC1–AC5, AC28–AC29): MapLibre GL with OpenFreeMap's free
 * vector tiles (no key, no account). Loaded lazily, only when the map opens. Pins are HTML buttons
 * in MapLibre markers, rendered by the parent through portals. Rotation and pitch are off.
 * When the style or tiles do not load within 4 s (offline, blocked) it calls onFail and the parent
 * shows the offline drawing instead.
 */

setWorkerUrl(workerUrl)

export const STYLE = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
}

/** Space the map keeps clear for the chips (top) and the sheet or cards (bottom). */
export interface Insets {
  top: number
  bottom: number
}

export interface MapApi {
  fitTo(bounds: Bounds, animate: boolean): void
  /** Brings a point into the clear area (above the cards), panning only when it is hidden. */
  reveal(p: LngLat, animate: boolean, zoom?: number): void
  bounds(): Bounds | null
}

interface Props {
  ref?: Ref<MapApi>
  spaces: Space[]
  hidden: ReadonlySet<string>
  /** Collision order: earlier pins stay full size, later overlapping ones shrink to a dot. */
  priority: string[]
  pinWidth: (s: Space) => number
  renderPin: (s: Space, compact: boolean) => ReactNode
  initial: { camera: MapCamera } | { bounds: Bounds }
  theme: 'light' | 'dark'
  reduced: boolean
  insets: Insets
  user: LngLat | null
  onMoveEnd: (bounds: Bounds, camera: MapCamera) => void
  onBackgroundTap: () => void
  onReady: () => void
  onFail: (reason: string) => void
}

const PIN_H = 32
const LOAD_TIMEOUT_MS = 4000

export default function MapCanvas({ ref, spaces, hidden, priority, pinWidth, renderPin, initial, theme, reduced, insets, user, onMoveEnd, onBackgroundTap, onReady, onFail }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MlMap | null>(null)
  const markers = useRef(new Map<string, { marker: Marker; el: HTMLDivElement }>())
  const userMarker = useRef<Marker | null>(null)
  const [els, setEls] = useState<Map<string, HTMLDivElement>>(new Map())
  const [compact, setCompact] = useState<ReadonlySet<string>>(new Set())
  const latest = useRef({ onMoveEnd, onBackgroundTap, onReady, onFail, insets, hidden, priority, pinWidth, reduced })
  latest.current = { onMoveEnd, onBackgroundTap, onReady, onFail, insets, hidden, priority, pinWidth, reduced }
  const loaded = useRef(false)
  const failed = useRef(false)

  const padding = () => {
    const { top, bottom } = latest.current.insets
    return { top: top + 24, bottom: bottom + 24, left: 32, right: 32 }
  }

  // Shrinks overlapping pins to dots, keeping the most important ones full size (AC9).
  const relayout = useRef(() => {})
  relayout.current = () => {
    const map = mapRef.current
    if (!map) return
    const placed: { x0: number; x1: number; y0: number; y1: number }[] = []
    const next = new Set<string>()
    const byId = new Map(spaces.map((s) => [s.id, s]))
    for (const id of latest.current.priority) {
      const s = byId.get(id)
      if (!s || latest.current.hidden.has(id)) continue
      const p = map.project([s.geo.lng, s.geo.lat])
      const w = latest.current.pinWidth(s) / 2 + 2
      const r = { x0: p.x - w, x1: p.x + w, y0: p.y - PIN_H / 2 - 2, y1: p.y + PIN_H / 2 + 2 }
      if (placed.some((q) => r.x0 < q.x1 && r.x1 > q.x0 && r.y0 < q.y1 && r.y1 > q.y0)) next.add(id)
      else placed.push(r)
    }
    setCompact((prev) => (prev.size === next.size && [...next].every((id) => prev.has(id)) ? prev : next))
  }

  useLayoutEffect(() => {
    const container = box.current
    if (!container) return
    let map: MlMap
    try {
      map = new MlMapClass({
        container,
        style: STYLE[theme],
        ...('camera' in initial
          ? { center: [initial.camera.lng, initial.camera.lat] as [number, number], zoom: initial.camera.zoom }
          : { bounds: [initial.bounds[0], initial.bounds[1], initial.bounds[2], initial.bounds[3]] as [number, number, number, number], fitBoundsOptions: { padding: padding() } }),
        minZoom: 8,
        maxZoom: 17,
        maxBounds: [
          [49.3, 25.5],
          [50.95, 27.1],
        ],
        renderWorldCopies: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        maxPitch: 0,
        cooperativeGestures: false,
        pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        // Added below as our own compact control, so it can start folded (map fixes, 5 Dec).
        attributionControl: false,
      })
    } catch {
      failed.current = true
      latest.current.onFail('webgl')
      return
    }
    mapRef.current = map
    map.addControl(new AttributionControl({ compact: true }), 'bottom-right')
    const stopAttrib = keepAttributionFolded(container)
    map.touchZoomRotate.disableRotation()
    map.keyboard.disableRotation()

    const timer = window.setTimeout(() => {
      if (!loaded.current && !failed.current) {
        failed.current = true
        latest.current.onFail('timeout')
      }
    }, LOAD_TIMEOUT_MS)
    // No style, or three tile errors before any tile arrived: the network is not there (offline,
    // blocked venue Wi-Fi). A stray tile error once the map works is ignored.
    let tileOk = false
    let tileErrors = 0
    map.on('data', (e) => {
      if ((e as { tile?: unknown }).tile) tileOk = true
    })
    map.on('error', () => {
      if (failed.current) return
      if (map.isStyleLoaded() && (tileOk || ++tileErrors < 3)) return
      failed.current = true
      window.clearTimeout(timer)
      latest.current.onFail('error')
    })
    map.on('load', () => {
      if (failed.current) return
      loaded.current = true
      window.clearTimeout(timer)
      latest.current.onReady()
      relayout.current()
    })
    let frame = 0
    map.on('move', () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => relayout.current())
    })
    map.on('moveend', () => {
      const b = map.getBounds()
      const c = map.getCenter()
      latest.current.onMoveEnd([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], { lng: c.lng, lat: c.lat, zoom: map.getZoom() })
    })
    map.on('click', (e) => {
      // Pin taps never reach the canvas (they are buttons above it); this is a tap on the map itself.
      if ((e.originalEvent.target as HTMLElement | null)?.closest('[data-pin]')) return
      latest.current.onBackgroundTap()
    })

    const made = new Map<string, HTMLDivElement>()
    for (const s of spaces) {
      const el = document.createElement('div')
      el.dataset.pin = s.id
      const marker = new MlMarker({ element: el, anchor: 'center' }).setLngLat([s.geo.lng, s.geo.lat]).addTo(map)
      markers.current.set(s.id, { marker, el })
      made.set(s.id, el)
    }
    setEls(made)
    // The first frame's size can change once the page settles (safe areas, tab bar).
    const ro = new ResizeObserver(() => map.resize())
    ro.observe(container)

    return () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
      ro.disconnect()
      stopAttrib()
      markers.current.clear()
      userMarker.current = null
      mapRef.current = null
      map.remove()
    }
    // The map is made once; later prop changes are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Light / dark style (AC5). Markers are HTML, so they survive the style swap.
  const firstTheme = useRef(theme)
  useEffect(() => {
    if (theme === firstTheme.current) return
    firstTheme.current = theme
    mapRef.current?.setStyle(STYLE[theme])
  }, [theme])

  // Selected pin on top; filtered-out pins fade and stop taking taps (AC9, AC17).
  useEffect(() => {
    for (const [id, { el }] of markers.current) {
      // MapLibre sets the marker's own opacity on every frame, so the fade is on its content.
      const off = hidden.has(id)
      el.classList.toggle('d-pin-off', off)
      el.setAttribute('aria-hidden', off ? 'true' : 'false')
    }
    relayout.current()
  }, [hidden, priority, reduced])

  // Stacking: the selected pin on top, then the small dots (so a dot under a full pin stays tappable),
  // then full pins in priority order.
  useEffect(() => {
    const n = priority.length
    for (const [id, { el }] of markers.current) {
      const rank = n - Math.max(0, priority.indexOf(id))
      el.style.zIndex = String(id === priority[0] && !compact.has(id) && rank === n ? 3 * n : compact.has(id) ? 2 * n + rank : rank)
    }
  }, [priority, compact])

  // "You are here": only for a location the renter shared, never a fallback point.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!user) {
      userMarker.current?.remove()
      userMarker.current = null
      return
    }
    if (!userMarker.current) {
      const el = document.createElement('div')
      el.className = 'd-map-me'
      el.setAttribute('aria-hidden', 'true')
      userMarker.current = new MlMarker({ element: el }).setLngLat([user.lng, user.lat]).addTo(map)
    } else userMarker.current.setLngLat([user.lng, user.lat])
  }, [user])

  useImperativeHandle(ref, () => ({
    fitTo(b, animate) {
      const map = mapRef.current
      if (!map) return
      map.fitBounds(
        [
          [b[0], b[1]],
          [b[2], b[3]],
        ],
        { padding: padding(), maxZoom: 14, duration: animate && !latest.current.reduced ? 500 : 0 },
      )
    },
    reveal(p, animate, zoom) {
      const map = mapRef.current
      if (!map) return
      const pad = padding()
      const pt = map.project([p.lng, p.lat])
      const { clientWidth: w, clientHeight: h } = map.getContainer()
      const clear = pt.x > pad.left && pt.x < w - pad.right && pt.y > pad.top && pt.y < h - pad.bottom
      if (clear && zoom === undefined) return
      const opts = { center: [p.lng, p.lat] as [number, number], zoom: zoom ?? map.getZoom(), padding: pad }
      if (animate && !latest.current.reduced) map.easeTo({ ...opts, duration: 450 })
      else map.jumpTo(opts)
    },
    bounds() {
      const map = mapRef.current
      if (!map) return null
      const b = map.getBounds()
      return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]
    },
  }))

  return (
    <>
      {/* MapLibre's CSS makes its container position: relative, so it fills a positioned wrapper. */}
      <div className="absolute inset-0">
        <div ref={box} className="h-full w-full" role="region" aria-label="Map of spaces in Dammam, Al Khobar and Dhahran" />
      </div>
      {spaces.map((s) => {
        const el = els.get(s.id)
        return el ? createPortal(renderPin(s, compact.has(s.id)), el, s.id) : null
      })}
    </>
  )
}

/**
 * MapLibre opens its compact attribution by itself when the credit text first arrives (after the
 * map's load event) and again after a style swap, and folds it only on the first drag. Keep it folded
 * behind its "i" unless the visitor taps that button; the full credit is also written out in the
 * list sheet (MapCredits). OpenStreetMap's licence needs the credit, so it is folded, never removed.
 */
function keepAttributionFolded(container: HTMLElement): () => void {
  let tappedAt = -Infinity
  const onTap = (e: Event) => {
    if ((e.target as HTMLElement | null)?.closest('.maplibregl-ctrl-attrib-button')) tappedAt = performance.now()
  }
  container.addEventListener('click', onTap, true)
  const fold = (el: Element) => {
    if (el.classList.contains('maplibregl-compact-show') && performance.now() - tappedAt > 400) el.classList.remove('maplibregl-compact-show')
  }
  const mo = new MutationObserver((records) => {
    for (const r of records) if (r.target instanceof Element && r.target.classList.contains('maplibregl-ctrl-attrib')) fold(r.target)
  })
  const attrib = container.querySelector('.maplibregl-ctrl-attrib')
  if (attrib) {
    fold(attrib)
    mo.observe(attrib, { attributes: true, attributeFilter: ['class'] })
  }
  return () => {
    mo.disconnect()
    container.removeEventListener('click', onTap, true)
  }
}
