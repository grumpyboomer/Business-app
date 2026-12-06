import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { SPACE_TYPE_LABEL } from '../../config/business'
import type { AngleNumber, Space } from '../../data/types'
import { isLicensed } from '../../lib/licences'
import { formatSAR } from '../../lib/pricing'
import SpaceImage from '../SpaceImage'
import { TourChip } from '../LookAround'
import IconButton from '../ui/IconButton'
import Icon from '../ui/Icon'

/**
 * An example space on Explore: a swipeable photo carousel (Airbnb pill dots, at most 5), the
 * Example badge, a "360°" glass chip that opens the full-screen example tour, and the facts with
 * the number first. Tapping the card opens the space page with the shared-photo morph
 * (layoutId="space-photo-<id>").
 *
 * The 360° chip is the tour360 track's TourChip (it renders nothing without a tour).
 * Overlays (benchmark R2): 360° top-left, the Save heart top-right (44 × 44, the same Saved list
 * as the map, Matches and the space page), "Licence being checked" bottom-left above the dots.
 */
export default function SpaceCarousel({
  space,
  onOpen,
  priority = false,
  saved = false,
  onToggleSave,
}: {
  space: Space
  onOpen: () => void
  /** Load the first photo eagerly (first card on screen). */
  priority?: boolean
  /** In the renter's Saved list (state.shortlist). */
  saved?: boolean
  /** Shows the heart when given. */
  onToggleSave?: () => void
}) {
  const angles: AngleNumber[] = space.photos.length ? space.photos.map((a) => a.n) : [space.heroAngle ?? 1]
  // Lead with the hero angle.
  const hero = space.heroAngle ?? 1
  const ordered = [hero, ...angles.filter((a) => a !== hero)].filter((a, i, xs) => xs.indexOf(a) === i)
  const [page, setPage] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => setPage(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))))
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [])

  const goTo = (i: number) => {
    const el = scroller.current
    if (!el) return
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' })
  }

  return (
    <article aria-label={space.name} className="relative">
      <motion.div layoutId={`space-photo-${space.id}`} className="relative overflow-hidden rounded-[20px] bg-deep" style={{ borderRadius: 20 }}>
        <div
          ref={scroller}
          className="d-snap-x aspect-[3/2] w-full"
          tabIndex={0}
          role="group"
          aria-roledescription="carousel"
          aria-label={`Photos of ${space.name}, ${page + 1} of ${ordered.length}`}
        >
          {ordered.map((n, i) => (
            <button
              key={n}
              type="button"
              onClick={onOpen}
              tabIndex={-1}
              aria-label={`Open ${space.name}`}
              className="relative h-full w-full shrink-0"
            >
              <SpaceImage space={space} kind="empty" angle={n} lazy={!(priority && i === 0)} className="absolute inset-0 h-full w-full" />
            </button>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-deep/45 to-transparent" aria-hidden="true" />
        <div className="absolute start-3 top-3 flex gap-1.5">
          <TourChip space={space} />
          {space.isNew && <span className="d-photo-chip">New</span>}
        </div>
        {onToggleSave && (
          <IconButton
            tone="glass"
            label={saved ? `Remove ${space.name} from saved` : `Save ${space.name}`}
            aria-pressed={saved}
            onClick={onToggleSave}
            className="absolute end-2 top-2"
          >
            <Icon name="heart" fill={saved} size={20} className="text-accent" />
          </IconButton>
        )}
        {!isLicensed(space) && (
          <span className="glass absolute bottom-11 start-3 rounded-full px-3 py-1.5 text-[13px] font-semibold text-ink">Licence being checked</span>
        )}
        {ordered.length > 1 && <Dots count={ordered.length} page={page} onGo={goTo} name={space.name} />}
      </motion.div>

      <button type="button" onClick={onOpen} className="focus-ring mt-2.5 block w-full rounded-[12px] text-left">
        <span className="flex items-baseline justify-between gap-3">
          <span className="truncate font-display text-[17px] font-semibold text-ink">{space.name}</span>
          <span className="shrink-0 text-[15px] text-ink">
            <span aria-hidden="true">★ </span>
            {space.sampleRating.toFixed(1)}
            <span className="sr-only"> rating</span>
          </span>
        </span>
        {/* Explore v2 (6 Dec): the price right under the name, so the first card's name and price
            show above the tab bar on an iPhone 12; the place and size share one line. */}
        <span className="block text-[15px] text-ink">
          <span className="font-semibold tabular-nums">{formatSAR(space.pricePerHour)}</span> an hour · from {space.minHours} hours
        </span>
        <span className="block truncate text-[15px] text-slate">
          {SPACE_TYPE_LABEL[space.type]} · {space.district}, {space.city} · up to {space.capacity}
        </span>
      </button>
    </article>
  )
}

/** Pill dots, at most 5 visible; each is a 24 × 44 px button (the tap alternative to swiping). */
function Dots({ count, page, onGo, name }: { count: number; page: number; onGo: (i: number) => void; name: string }) {
  const max = 5
  const start = Math.max(0, Math.min(count - max, page - 2))
  const shown = Array.from({ length: Math.min(count, max) }, (_, k) => start + k)
  return (
    <div className="absolute inset-x-0 bottom-0 flex justify-center">
      {shown.map((i, k) => (
        <button
          key={i}
          type="button"
          onClick={() => onGo(i)}
          aria-label={`Photo ${i + 1} of ${count} of ${name}`}
          aria-current={i === page ? 'true' : undefined}
          className="grid h-11 w-6 place-items-center"
        >
          <span className="d-dot" data-on={i === page} data-edge={(k === 0 && start > 0) || (k === shown.length - 1 && start + max < count)} />
        </button>
      ))}
    </div>
  )
}
