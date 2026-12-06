import { useEffect, useRef, useState, type DetailedHTMLProps, type HTMLAttributes } from 'react'
import { spotNumber, type Tour } from '../../data/tours'

/**
 * 3D dollhouse (P2): an example low-poly model of the tour's layout in <model-viewer>, with
 * AR Quick Look on iPhone. The GLB is drawn from the floor plan by
 * src/components/tour/dollhouse/make_dollhouse.py (1 plan unit = 0.1 m), so it is an example,
 * not a survey. With no `ios-src`, model-viewer builds the USDZ for Quick Look on the device.
 *
 * Reduce Motion: no auto-rotate, no interaction prompt.
 */

type ModelViewerProps = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
  src: string
  alt: string
  poster?: string
  ar?: string
  'ar-modes'?: string
  'ar-scale'?: string
  'camera-controls'?: string
  'auto-rotate'?: string
  'auto-rotate-delay'?: string
  'rotation-per-second'?: string
  'camera-orbit'?: string
  'min-camera-orbit'?: string
  'max-camera-orbit'?: string
  'field-of-view'?: string
  'interaction-prompt'?: string
  'shadow-intensity'?: string
  exposure?: string
  'environment-image'?: string
  'touch-action'?: string
  loading?: string
}

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': ModelViewerProps
    }
  }
}

interface ModelViewerElement extends HTMLElement {
  canActivateAR?: boolean
  activateAR?: () => Promise<void>
  cameraOrbit?: string
  getDimensions?: () => { x: number; y: number; z: number }
  getCameraOrbit?: () => { theta: number; phi: number; radius: number }
  getFieldOfView?: () => number
  jumpCameraToGoal?: () => void
}

/**
 * Zoom so the model fills the phone's width without cropping (4 Dec): the box's width and
 * height as seen from the opening turn and tilt, against the camera's field of view, plus half
 * its depth for perspective.
 */
function fitToScreen(el: ModelViewerElement) {
  const dims = el.getDimensions?.()
  const orbit = el.getCameraOrbit?.()
  const vfovDeg = el.getFieldOfView?.()
  if (!dims || !orbit || !vfovDeg || !el.clientWidth || !el.clientHeight) return
  const { theta, phi } = orbit
  const aspect = el.clientWidth / el.clientHeight
  const v = (vfovDeg * Math.PI) / 180
  const h = 2 * Math.atan(Math.tan(v / 2) * aspect)
  const across = Math.abs(dims.x * Math.cos(theta)) + Math.abs(dims.z * Math.sin(theta))
  const deep = Math.abs(dims.x * Math.sin(theta)) + Math.abs(dims.z * Math.cos(theta))
  const tall = deep * Math.cos(phi) + dims.y * Math.sin(phi)
  const along = deep * Math.sin(phi) + dims.y * Math.cos(phi)
  const r = Math.max(across / 2 / Math.tan(h / 2), tall / 2 / Math.tan(v / 2)) * 1.04 + along / 2
  el.cameraOrbit = `${theta}rad ${phi}rad ${r.toFixed(2)}m`
  el.jumpCameraToGoal?.()
}

export interface DollhouseProps {
  model: NonNullable<Tour['model']>
  tour: Tour
  reduced: boolean
  onPickRoom: (sceneId: string) => void
}

/** Plan point (0.1 m units, 320 × 200 plan) to model metres, centred on the origin. */
function toModel(x: number, y: number): string {
  return `${(x / 10 - 16).toFixed(2)}m 2.9m ${(y / 10 - 10).toFixed(2)}m`
}

/**
 * The opening view. A space's own model keeps its session's turn and tilt but always fits the
 * whole model on screen (radius 'auto'), so no model opens cropped or tiny (4 Dec).
 */
function fitOrbit(model: DollhouseProps['model']): string {
  const orbit = model.orbit ?? '160deg 48deg 62m'
  return model.ownSpace ? orbit.replace(/\S+$/, 'auto') : orbit
}

export default function Dollhouse({ model, tour, reduced, onPickRoom }: DollhouseProps) {
  const ref = useRef<ModelViewerElement | null>(null)
  const [ready, setReady] = useState(false)
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>('loading')
  const [canAR, setCanAR] = useState(false)

  // Load the web component only when the 3D mode opens (it brings three.js with it).
  useEffect(() => {
    let alive = true
    import('@google/model-viewer')
      .then(() => alive && setReady(true))
      .catch(() => alive && setState('error'))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!ready || !el) return
    const onLoad = () => {
      if (model.ownSpace) fitToScreen(el)
      setState('loaded')
      setCanAR(Boolean(el.canActivateAR))
    }
    const onError = () => setState('error')
    el.addEventListener('load', onLoad)
    el.addEventListener('error', onError)
    return () => {
      el.removeEventListener('load', onLoad)
      el.removeEventListener('error', onError)
    }
  }, [ready, model.ownSpace])

  const rooms = tour.scenes.filter((s) => s.plan)

  return (
    <div className="relative h-full w-full bg-deep">
      {ready && (
        <model-viewer
          ref={(el: HTMLElement | null) => {
            ref.current = el as ModelViewerElement | null
          }}
          className="block h-full w-full"
          style={{ background: 'transparent', ['--poster-color' as string]: 'transparent' }}
          src={model.src}
          alt={model.alt}
          poster={model.poster}
          ar=""
          ar-modes="quick-look webxr scene-viewer"
          ar-scale="auto"
          camera-controls=""
          touch-action="pan-y"
          camera-orbit={fitOrbit(model)}
          min-camera-orbit={model.ownSpace ? 'auto 10deg auto' : 'auto 10deg 20m'}
          max-camera-orbit={model.ownSpace ? 'auto 82deg auto' : 'auto 82deg 95m'}
          shadow-intensity="0.8"
          exposure="1.05"
          environment-image="neutral"
          interaction-prompt={reduced ? 'none' : 'auto'}
          {...(reduced ? {} : { 'auto-rotate': '', 'auto-rotate-delay': '1500', 'rotation-per-second': '8deg' })}
        >
          {rooms.map((s) => (
            <button
              key={s.id}
              type="button"
              slot={`hotspot-${s.id}`}
              data-position={model.spots?.[s.id] ?? toModel(s.plan!.x, s.plan!.y)}
              data-normal="0m 1m 0m"
              className="tour-3d-pin focus-ring"
              onClick={() => onPickRoom(s.id)}
              aria-label={`Step into spot ${spotNumber(tour, s.id)}, ${s.title}`}
            >
              <span className="tour-3d-ring" aria-hidden="true">
                <span className="tour-hs-num">{spotNumber(tour, s.id)}</span>
              </span>
            </button>
          ))}
          {/* We draw our own AR button below; hide model-viewer's default one. */}
          <span slot="ar-button" hidden />
        </model-viewer>
      )}

      {state !== 'loaded' && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center text-paper">
          <p className="text-[15px] opacity-80">
            {state === 'error' ? 'The 3D view could not load. Try Look or Plan instead.' : 'Loading the 3D view…'}
          </p>
        </div>
      )}

      {/* Honesty line and hints, above the mode bar */}
      <div
        className="pointer-events-none absolute inset-x-3 flex flex-col items-center gap-2"
        style={{ bottom: 'calc(max(var(--safe-bottom), 12px) + 86px)' }}
      >
        {canAR && state === 'loaded' && (
          <button
            type="button"
            className="pointer-events-auto focus-ring pressable min-h-11 rounded-full bg-paper px-5 text-[15px] font-semibold text-deep"
            onClick={() => ref.current?.activateAR?.()}
          >
            View in your room
          </button>
        )}
        <div className="tour-scrim rounded-2xl px-3 py-2 text-center">
          <p className="text-[12px] leading-4 text-paper/85">
            Drag to turn · pinch to zoom · tap a room to step in
          </p>
        </div>
      </div>
    </div>
  )
}
