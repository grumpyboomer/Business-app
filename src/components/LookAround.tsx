import { Link, useNavigate } from 'react-router-dom'
import '../styles/home.css'
import type { Space } from '../data/types'
import { tourCredit, tourForSpace, tourHonesty } from '../data/tours'
import { useDemoStep } from '../lib/demo/useDemoStep'
import { demoWait } from '../lib/demo/bus'
import { useShell } from './shell/ShellContext'
import { waitForDemoTour } from './tour/tourDemo'
import { SparkleText } from './ai/Sparkle'

/**
 * "Look around": the 360° entry card on the space page. It shows the tour's first scene as a
 * still preview and opens the full-screen tour at /space/:id/tour (TourPage).
 *
 * It also registers the autopilot step 'space.tour' (it lives on the space page, where the
 * autopilot expects it): open the tour in demo mode, wait for the guided tour to end, come back.
 *
 * MOCKED: the sample spaces are fictional; their 360s are AI-made and say so (tourHonesty).
 */
export default function LookAround({ space }: { space: Space }) {
  const tour = tourForSpace(space.id)
  const to = `/space/${space.id}/tour`
  useSpaceTourDemo(space)

  if (!tour) {
    return (
      <div className="card flex aspect-[16/9] w-full items-center justify-center p-6 text-center">
        <p className="text-[15px] text-slate">No 360° view for this space yet. The owner can add one after the listing goes live.</p>
      </div>
    )
  }

  const first = tour.scenes.find((s) => s.id === tour.firstScene) ?? tour.scenes[0]
  const rooms = tour.scenes.length

  return (
    <Link
      to={to}
      className="focus-ring pressable group relative block overflow-hidden rounded-2xl bg-deep text-paper"
      aria-label={`Open the 360° tour of ${space.name}. ${tourHonesty(tour)}.`}
    >
      <img
        src={first.preview}
        alt=""
        className="aspect-[16/9] w-full object-cover opacity-90 transition-transform duration-500 group-hover:scale-[1.03]"
        loading="lazy"
        draggable={false}
      />
      <div className="tour-shade-bottom pointer-events-none absolute inset-0" aria-hidden="true" />
      <span className="badge absolute left-3 top-3 bg-white text-ink"><SparkleText text={tourHonesty(tour)} /></span>
      <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-[19px] font-semibold leading-6">Open 360° tour</p>
          <p className="truncate text-[13px] leading-5 opacity-85">
            {rooms > 1 ? `${rooms} spots · map · guided tour` : 'Drag to look around · guided tour'}
            {tour.model ? ' · 3D' : ''}
          </p>
          <p className="text-[11px] font-medium leading-4 opacity-75"><SparkleText text={tourCredit(tour)} /></p>
        </div>
        <span className="grid h-11 min-w-11 shrink-0 place-items-center rounded-full bg-mint px-3 font-display text-[15px] font-bold text-deep" aria-hidden="true">
          360°
        </span>
      </div>
    </Link>
  )
}

/**
 * Registers the autopilot step 'space.tour' on the space page: open the tour in demo mode, wait
 * for the guided tour to end, come back. The space page calls it directly since the hero's 360°
 * chip replaced the LookAround card there.
 */
export function useSpaceTourDemo(space: Pick<Space, 'id'>) {
  const tour = tourForSpace(space.id)
  const navigate = useNavigate()
  const shell = useShell()
  useDemoStep('space.tour', async ({ signal }) => {
    if (!tour || signal.aborted) return
    navigate(`/space/${space.id}/tour`, { state: { demo: true } })
    await waitForDemoTour(signal)
    if (signal.aborted) return
    shell.goBack()
    await demoWait(600, signal)
  })
}

/**
 * Glass "360°" chip for photos (Explore carousels, match cards, the space hero) on spaces that have
 * a tour. It opens the full-screen tour; the ::before strip gives it a 44 pt hit area.
 * The caller positions it. Renders nothing for a space with no tour.
 */
export function TourChip({ space }: { space: Pick<Space, 'id' | 'name'> }) {
  const tour = tourForSpace(space.id)
  if (!tour) return null
  return (
    <Link
      to={`/space/${space.id}/tour`}
      aria-label={`360° tour of ${space.name}. ${tourHonesty(tour)}`}
      className="focus-ring pressable d-photo-chip relative min-h-9 before:absolute before:inset-x-0 before:-inset-y-[7px] before:content-['']"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
        <ellipse cx="12" cy="12" rx="9" ry="4" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M12 3v18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      360°
    </Link>
  )
}
