import { getSpace, SPACES } from '../../data/spaces'
import { tourForSpace } from '../../data/tours'
import { loadPannellum } from '../../components/tour/pannellum'
// The same URL MapCanvas gives MapLibre (a plain string here: the worker itself loads with the map).
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import type { Space } from '../../data/types'
import { boundsOf, type Bounds } from '../geo'
import { emptyPhotoPath, previewEvents, previewPath } from '../photos'

/**
 * Warms everything an Autopilot run touches before its first tap (6 Dec 2026). On a cold first
 * visit the steps used to time out while lazy chunks, photos, 360° panoramas, the dollhouse and
 * the map were still downloading, and every later step then missed its screen too.
 *
 * What it loads: the lazy route chunks (map, 360° viewer, dollhouse, model-viewer), the fonts,
 * the map style with its sprite, glyphs and the demo area's tiles, and for each space in the
 * script its photos, set-up previews, 360° panoramas and GLB dollhouse. Images stay referenced
 * here, so the page's own <img> and the tour reuse them from memory. Nothing it loads is required:
 * a file that fails (offline map tiles, say) is logged and the run goes on.
 */

export interface PreloadResult {
  ms: number
  total: number
  failed: string[]
}

export interface PreloadOptions {
  /** Spaces whose pictures, tour and dollhouse the script shows. */
  spaceIds: readonly string[]
  theme: 'light' | 'dark'
  signal?: AbortSignal
  /** Called with 0..1 as files finish. */
  onProgress?: (share: number) => void
  /** Files loading at once. */
  concurrency?: number
}

interface Task {
  what: string
  run: () => Promise<unknown>
}

/** Decoded images, kept so the browser's memory cache serves them to the screens. */
const kept: HTMLImageElement[] = []

function image(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      kept.push(img)
      void img.decode?.().catch(() => {})
      resolve()
    }
    img.onerror = () => reject(new Error(`image ${src}`))
    img.src = src
  })
}

async function fetchOk(url: string, as: 'json'): Promise<unknown>
async function fetchOk(url: string, as?: 'blob'): Promise<Blob>
async function fetchOk(url: string, as: 'json' | 'blob' = 'blob'): Promise<unknown> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  return as === 'json' ? res.json() : res.blob()
}

/** Every file a space shows in the script: photos, set-up previews, 360° scenes and dollhouse. */
export function spaceFiles(space: Space): { images: string[]; files: string[] } {
  const images: string[] = space.photos.map((a) => emptyPhotoPath(space, a.n))
  for (const e of previewEvents(space)) {
    for (const a of space.photos) if (a.previews[e]) images.push(previewPath(space, e, a.n))
  }
  const tour = tourForSpace(space.id)
  for (const s of tour?.scenes ?? []) {
    images.push(s.image)
    if (s.preview) images.push(s.preview)
  }
  return { images: [...new Set(images)], files: tour?.model ? [tour.model.src] : [] }
}

// --- Map: style, sprite, glyphs and the demo area's vector tiles ---------------------------

const lng2x = (lng: number, z: number) => Math.floor(((lng + 180) / 360) * 2 ** z)
const lat2y = (lat: number, z: number) => {
  const r = (lat * Math.PI) / 180
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z)
}

/** z/x/y of the tiles a phone-sized map fitted to `bounds` asks for, at its zoom and one closer. */
export function tilesFor(bounds: Bounds, widthPx = 390, max = 40): [number, number, number][] {
  const [w, s, e, n] = bounds
  // 512 px vector tiles; the map fits the bounds with some padding, so start a little wider.
  const span = Math.max(e - w, 0.01) * 1.4
  const fit = Math.floor(Math.log2((widthPx / 512) * (360 / span)))
  const out: [number, number, number][] = []
  for (const z of [fit, fit + 1]) {
    const padX = (e - w) * 0.3, padY = (n - s) * 0.5
    for (let x = lng2x(w - padX, z); x <= lng2x(e + padX, z); x++) {
      for (let y = lat2y(n + padY, z); y <= lat2y(s - padY, z); y++) {
        if (out.length < max) out.push([z, x, y])
      }
    }
  }
  return out
}

interface MapStyle {
  sources?: Record<string, { type?: string; url?: string; tiles?: string[] }>
  sprite?: string
  glyphs?: string
  layers?: { layout?: { 'text-font'?: unknown } }[]
}

/** The style first, then everything it points at, as extra tasks. */
async function mapTasks(styleUrl: string, bounds: Bounds): Promise<Task[]> {
  const style = (await fetchOk(styleUrl, 'json')) as MapStyle
  const tasks: Task[] = []
  const vector = Object.values(style.sources ?? {}).find((s) => s.type === 'vector')
  let templates = vector?.tiles
  if (!templates && vector?.url) templates = ((await fetchOk(vector.url, 'json')) as { tiles?: string[] }).tiles
  const template = templates?.[0]
  if (template) {
    for (const [z, x, y] of tilesFor(bounds)) {
      const url = template.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y))
      tasks.push({ what: `map tile ${z}/${x}/${y}`, run: () => fetchOk(url) })
    }
  }
  if (style.sprite) {
    const base = style.sprite + (window.devicePixelRatio > 1 ? '@2x' : '')
    tasks.push({ what: 'map sprite', run: () => fetchOk(`${base}.json`) }, { what: 'map sprite image', run: () => fetchOk(`${base}.png`) })
  }
  if (style.glyphs) {
    const stacks = new Set<string>()
    for (const l of style.layers ?? []) {
      const f = l.layout?.['text-font']
      if (Array.isArray(f) && f.every((x) => typeof x === 'string')) stacks.add(f.join(','))
    }
    for (const stack of [...stacks].slice(0, 4)) {
      const url = style.glyphs.replace('{fontstack}', encodeURIComponent(stack)).replace('{range}', '0-255')
      tasks.push({ what: `map glyphs ${stack}`, run: () => fetchOk(url) })
    }
  }
  return tasks
}

// --- Runner -----------------------------------------------------------------------------------

/** Loads it all, a few files at a time. Never throws; resolves early if `signal` aborts. */
export async function preloadDemo(options: PreloadOptions): Promise<PreloadResult> {
  const { spaceIds, theme, signal, onProgress, concurrency = 6 } = options
  const started = performance.now()
  const spaces = spaceIds.map((id) => getSpace(id)).filter((s): s is Space => !!s)
  const failed: string[] = []
  let done = 0
  let total = 0

  // Chunks and fonts first (the screens cannot draw without them), then the pictures.
  const queue: Task[] = [
    { what: 'map screen', run: () => import('../../components/discover/map/ExploreMapView') },
    {
      what: 'map engine',
      run: async () => {
        const m = await import('../../components/discover/map/MapCanvas')
        // The style lists the tiles, sprite and glyphs: queue those once it is here.
        const bounds = boundsOf(SPACES.map((s) => s.geo))
        if (bounds) {
          const extra = await mapTasks(m.STYLE[theme], bounds).catch((err: unknown) => {
            failed.push(`map style (${String(err)})`)
            return []
          })
          total += extra.length
          queue.push(...extra)
        }
      },
    },
    { what: 'map worker', run: () => fetchOk(mapWorkerUrl) },
    { what: '360° viewer', run: loadPannellum },
    { what: 'dollhouse', run: () => import('../../components/tour/Dollhouse') },
    { what: '3D viewer', run: () => import('@google/model-viewer') },
    {
      what: 'fonts',
      run: () => Promise.all(['600 16px Lexend', '700 16px Lexend', '400 16px "DM Sans"', '600 16px "DM Sans"'].map((f) => document.fonts?.load(f))),
    },
  ]
  for (const space of spaces) {
    const { images, files } = spaceFiles(space)
    for (const src of files) queue.push({ what: src, run: () => fetchOk(src) })
    for (const src of images) queue.push({ what: src, run: () => image(src) })
  }
  total += queue.length
  onProgress?.(0)

  const worker = async () => {
    for (;;) {
      if (signal?.aborted) return
      const task = queue.shift()
      if (!task) return
      try {
        await task.run()
      } catch (err) {
        failed.push(`${task.what} (${err instanceof Error ? err.message : String(err)})`)
      }
      done++
      onProgress?.(total ? done / total : 1)
    }
  }
  // The map engine adds its tiles to the queue while the others run, so workers that find the
  // queue empty early wait for it before they stop.
  const first = Array.from({ length: concurrency }, worker)
  await Promise.all(first)
  if (queue.length && !signal?.aborted) await Promise.all(Array.from({ length: concurrency }, worker))

  const ms = Math.round(performance.now() - started)
  console.info(`[demo] preload: ${done} of ${total} files in ${(ms / 1000).toFixed(1)} s${failed.length ? `, ${failed.length} failed: ${failed.slice(0, 5).join('; ')}` : ''}`)
  return { ms, total, failed }
}

/** Spaces a schedule (storyboard) shows: map pins and cards, list cards, and /space/<id> routes. */
export function scheduleSpaceIds(events: readonly { target?: string; route?: string }[]): string[] {
  const ids = new Set<string>()
  const full = (id: string) => SPACES.find((s) => s.id === id || s.id.startsWith(id + '-'))?.id
  for (const e of events) {
    const m = /^(?:map\.(?:pin|card|row)|explore\.card)\.(.+)$/.exec(e.target ?? '') ?? /^\/space\/([^/?]+)/.exec(e.route ?? '')
    const id = m && full(m[1])
    if (id) ids.add(id)
  }
  return [...ids]
}
