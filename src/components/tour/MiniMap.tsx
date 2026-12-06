import { useEffect, useRef } from 'react'
import { planHeading, sceneOf, type MapShape, type Tour } from '../../data/tours'
import type { PannellumViewer } from './pannellum'

/**
 * SVG map of the 360° spots with "you are here": every spot is a numbered pin (the names are in the
 * list below it, 4 Dec), the current pin is filled and pulses, and a view cone
 * turns with the yaw (polled from Pannellum each frame; it has no yaw event).
 *
 * - `variant="compact"`: a small map in the corner of the tour, one button that opens the Plan sheet.
 * - `variant="full"`: the plan inside the Plan sheet; every room is also a real button below the map.
 * The plan is a drawn example layout, not a survey of the space.
 */
export interface MiniMapProps {
  tour: Tour
  sceneId: string
  viewer: PannellumViewer | null
  variant: 'compact' | 'full'
  onPickRoom?: (sceneId: string) => void
  onOpen?: () => void
}

const CONE_R = 46
/** Radius of a numbered spot pin, in plan units. */
const PIN_R = 13

/**
 * Pin centres in plan units, nudged apart so no two pins ever touch (4 Dec), kept inside the plan.
 * A pin starts where its 360° was taken.
 */
export function pinPositions(spots: { x: number; y: number }[]): { x: number; y: number }[] {
  const pts = spots.map((p) => ({ x: p.x, y: p.y }))
  const min = PIN_R * 2 + 8
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
  for (let round = 0; round < 100; round++) {
    let moved = false
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        const dx = pts[j].x - pts[i].x
        const dy = pts[j].y - pts[i].y
        const d = Math.hypot(dx, dy)
        if (d >= min) continue
        const ux = d ? dx / d : 1
        const uy = d ? dy / d : 0
        const push = (min - d) / 2 + 0.01
        pts[i].x -= ux * push
        pts[i].y -= uy * push
        pts[j].x += ux * push
        pts[j].y += uy * push
        moved = true
      }
    for (const p of pts) {
      p.x = clamp(p.x, PIN_R + 2, 320 - PIN_R - 2)
      p.y = clamp(p.y, PIN_R + 2, 200 - PIN_R - 2)
    }
    if (!moved) break
  }
  return pts
}

function conePath(hfov: number): string {
  const half = (Math.min(110, Math.max(30, hfov)) / 2) * (Math.PI / 180)
  const x = Math.sin(half) * CONE_R
  const y = -Math.cos(half) * CONE_R
  return `M0 0 L${-x.toFixed(1)} ${y.toFixed(1)} A${CONE_R} ${CONE_R} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Z`
}

export default function MiniMap({ tour, sceneId, viewer, variant, onPickRoom, onOpen }: MiniMapProps) {
  const cone = useRef<SVGGElement>(null)
  const wedge = useRef<SVGPathElement>(null)
  const scene = sceneOf(tour, sceneId)
  const plan = tour.plan
  const here = scene.plan
  // Where the cone starts: the current pin (kept in a ref for the per-frame loop).
  const atRef = useRef({ x: here?.x ?? 0, y: here?.y ?? 0 })

  // Turn the cone with the view, every frame, without re-rendering React.
  useEffect(() => {
    if (!viewer || !here) return
    let raf = 0
    let lastHeading = NaN
    let lastHfov = NaN
    const tick = () => {
      try {
        const heading = planHeading(scene, viewer.getYaw())
        const hfov = viewer.getHfov()
        if (Math.abs(heading - lastHeading) > 0.2 && cone.current) {
          cone.current.setAttribute('transform', `translate(${atRef.current.x} ${atRef.current.y}) rotate(${heading.toFixed(1)})`)
          lastHeading = heading
        }
        if (Math.abs(hfov - lastHfov) > 0.5 && wedge.current) {
          wedge.current.setAttribute('d', conePath(hfov))
          lastHfov = hfov
        }
      } catch {
        /* viewer between scenes */
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [viewer, scene, here])

  if (!plan || !here) return null
  const pins = pinPositions(plan.rooms.map((r) => tour.scenes.find((sc) => sc.id === r.sceneId)?.plan ?? { x: 160, y: 100 }))
  const hereIndex = plan.rooms.findIndex((r) => r.sceneId === sceneId)
  const at = hereIndex >= 0 ? pins[hereIndex] : here
  atRef.current = at
  const dark = variant === 'compact'
  const gradId = `cone-${variant}`

  const svg = (
    <svg viewBox="0 0 320 200" className="block h-auto w-full" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={gradId} cx="0" cy="0" r={CONE_R} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={dark ? 'var(--sr-mint)' : 'var(--c-accent)'} stopOpacity="0.75" />
          <stop offset="1" stopColor={dark ? 'var(--sr-mint)' : 'var(--c-accent)'} stopOpacity="0" />
        </radialGradient>
      </defs>
      {plan.shapes?.length ? (
        // The building, from the space's approved plan: shapes only, no text (4 Dec).
        plan.shapes.map((shape, i) => <MapShapeView key={i} shape={shape} dark={dark} />)
      ) : (
        <rect
          x="8" y="20" width="304" height="160" rx="6"
          fill="none"
          stroke={dark ? 'var(--sr-cloud)' : 'var(--c-ink)'}
          strokeOpacity={dark ? 0.35 : 0.25}
          strokeWidth="2"
          strokeDasharray="4 6"
        />
      )}
      <g ref={cone} transform={`translate(${at.x} ${at.y}) rotate(${planHeading(scene, scene.yaw)})`}>
        <path ref={wedge} d={conePath(72)} fill={`url(#${gradId})`} />
      </g>
      {/* Each spot is a numbered pin; the names are in the list below the map (4 Dec). */}
      {[...plan.rooms.keys()]
        .sort((a, b) => Number(plan.rooms[a].sceneId === sceneId) - Number(plan.rooms[b].sceneId === sceneId))
        .map((i) => {
          const room = plan.rooms[i]
          const current = room.sceneId === sceneId
          const { x: cx, y: cy } = pins[i]
          const accent = dark ? 'var(--sr-mint)' : 'var(--c-accent)'
          return (
            <g
              key={room.sceneId}
              transform={`translate(${cx} ${cy})`}
              onClick={variant === 'full' && onPickRoom ? () => onPickRoom(room.sceneId) : undefined}
              style={variant === 'full' ? { cursor: 'pointer' } : undefined}
            >
              {variant === 'full' && <circle r="22" fill="transparent" />}
              {current && <circle r={PIN_R} fill={accent} className="tour-map-dot-pulse" />}
              <circle
                r={PIN_R}
                fill={current ? accent : dark ? 'var(--sr-ink)' : 'var(--c-white)'}
                stroke={current ? (dark ? 'var(--sr-ink)' : 'var(--c-white)') : dark ? 'var(--sr-cloud)' : 'var(--c-ink)'}
                strokeOpacity={current ? 1 : 0.6}
                strokeWidth={current ? 3 : 2}
              />
              <text
                y="0.36em"
                textAnchor="middle"
                fontFamily="var(--sr-font-body)"
                fontWeight="700"
                fontSize={variant === 'full' ? 14 : 17}
                fill={current ? (dark ? 'var(--sr-ink)' : 'var(--c-white)') : dark ? 'var(--sr-cloud)' : 'var(--c-ink)'}
              >
                {i + 1}
              </text>
            </g>
          )
        })}
    </svg>
  )

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="focus-ring pressable tour-scrim block w-[132px] overflow-hidden rounded-2xl p-1.5 text-left"
        aria-label={`Floor plan. You are in the ${scene.title}. Open the plan`}
      >
        {svg}
      </button>
    )
  }

  return (
    <div>
      <div className="rounded-2xl border border-line bg-cloud p-2">{svg}</div>
      <p className="sr-only">You are in the {scene.title}.</p>
      <ul className="mt-4 grid gap-2" aria-label="Rooms">
        {plan.rooms.map((room, i) => {
          const current = room.sceneId === sceneId
          return (
            <li key={room.sceneId}>
              <button
                type="button"
                onClick={() => onPickRoom?.(room.sceneId)}
                aria-current={current ? 'location' : undefined}
                className={`focus-ring pressable flex min-h-12 w-full items-center justify-between rounded-xl border px-4 text-left text-[16px] font-semibold ${
                  current ? 'border-accent bg-accent-tint text-ink' : 'border-line bg-white text-ink'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[14px] font-bold ${
                      current ? 'bg-accent text-white' : 'border-2 border-ink/50 text-ink'
                    }`}
                  >
                    {i + 1}
                  </span>
                  {room.label}
                </span>
                <span className="text-[14px] font-medium text-slate">{current ? 'You are here' : 'Go'}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Colours of the map shapes, light (the Plan sheet) and dark (the small map over the 360°). */
const SHADE = '#D99A3D'
const GREEN = '#5FA35C'
const WATER = '#4FAEE0'

function MapShapeView({ shape, dark }: { shape: MapShape; dark: boolean }) {
  const ink = dark ? 'var(--sr-cloud)' : 'var(--c-ink)'
  const paper = dark ? 'var(--sr-ink)' : 'var(--c-white)'
  if (shape.kind === 'tree') {
    return (
      <g fill={GREEN} fillOpacity={dark ? 0.7 : 0.75}>
        {shape.points.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2.6" />
        ))}
      </g>
    )
  }
  const line = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  switch (shape.kind) {
    case 'floor':
      return <path d={shape.d} fill={dark ? 'var(--sr-cloud)' : '#EEE6D6'} fillOpacity={dark ? 0.1 : 1} stroke={ink} strokeOpacity={dark ? 0.55 : 0.6} strokeWidth="2" strokeLinejoin="round" />
    case 'room':
      return <path d={shape.d} fill={dark ? 'var(--sr-cloud)' : 'var(--c-white)'} fillOpacity={dark ? 0.16 : 1} stroke={ink} strokeOpacity={dark ? 0.7 : 0.75} strokeWidth="1.8" strokeLinejoin="round" />
    case 'service':
      return <path d={shape.d} fill={ink} fillOpacity={dark ? 0.24 : 0.13} stroke={ink} strokeOpacity={0.35} strokeWidth="1" />
    case 'upper':
      return <path d={shape.d} fill={ink} fillOpacity={0.05} stroke={ink} strokeOpacity={0.55} strokeWidth="1.4" strokeDasharray="4 3" />
    case 'open':
      return <path d={shape.d} fill="none" stroke={ink} strokeOpacity={0.4} strokeWidth="1.2" strokeDasharray="3 3" />
    case 'shade':
      return <path d={shape.d} fill={SHADE} fillOpacity={dark ? 0.3 : 0.24} stroke={SHADE} strokeOpacity={0.65} strokeWidth="1" />
    case 'green':
      return <path d={shape.d} fill={GREEN} fillOpacity={dark ? 0.35 : 0.3} />
    case 'water':
      return <path d={shape.d} fill={WATER} fillOpacity={dark ? 0.55 : 0.5} stroke={WATER} strokeWidth="1" />
    case 'street':
      return <path d={shape.d} fill={ink} fillOpacity={dark ? 0.14 : 0.08} />
    case 'edge':
      return <path d={shape.d} {...line} stroke={WATER} strokeWidth="2.6" />
    case 'wall':
      return <path d={shape.d} {...line} stroke={ink} strokeOpacity={0.75} strokeWidth="2.4" />
    case 'opening':
      return <path d={shape.d} {...line} stroke={paper} strokeWidth="3.5" strokeLinecap="butt" />
    default:
      return null
  }
}
