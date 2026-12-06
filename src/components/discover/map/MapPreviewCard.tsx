import { AnimatePresence, motion } from 'motion/react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Space } from '../../../data/types'
import { isLicensed } from '../../../lib/licences'
import { clampPill, edgeCounts, freeTodayCount, inPreview, pickPills, pillWidth, PILL_H, project, type Edge } from '../../../lib/mapPreview'
import { press, spring } from '../../../lib/motion'
import { formatSAR } from '../../../lib/pricing'

/**
 * The live map card on Explore and the slim dock that takes its place after scroll (map-entry
 * Option A, 6 Dec). The map is a pre-rendered snapshot (public/map/preview-*.webp, precached for
 * offline); the pins, counts and chip are live and follow the filters. One button each: a tap opens
 * the full map. No landmark, no "you are here" and no distances here.
 */

const CITIES = 'Dammam · Khobar · Dhahran'
const price = (s: Space) => formatSAR(s.pricePerHour)
const ARROW: Record<Edge, string> = { up: '↑', down: '↓', left: '←', right: '→' }

/** "11 spaces", "4 match your filters", or the empty line. */
function countLine(total: number, filtered: boolean): string {
  if (total === 0) return 'No spaces match · Open map to change filters'
  if (filtered) return `${total} ${total === 1 ? 'matches' : 'match'} your filters`
  return `${total} ${total === 1 ? 'space' : 'spaces'}`
}

export function MapPreviewCard({ spaces, filtered, theme, reduced, onOpen }: {
  /** The spaces that pass the filters (and the category chip). */
  spaces: Space[]
  /** True when any filter or category is on. */
  filtered: boolean
  theme: 'light' | 'dark'
  reduced: boolean
  onOpen: () => void
}) {
  const area = useRef<HTMLSpanElement>(null)
  const [width, setWidth] = useState(358)
  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    setWidth(el.clientWidth || 358)
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth || 358))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const total = spaces.length
  const free = freeTodayCount(spaces)
  const points = useMemo(() => spaces.filter(inPreview).map((space) => ({ space, ...project(space.geo) })), [spaces])
  const pills = useMemo(() => pickPills(points, width, price), [points, width])
  const edges = useMemo(() => edgeCounts(spaces), [spaces])
  const label = `Open the map. ${total} ${total === 1 ? 'space' : 'spaces'} in Dammam, Khobar and Dhahran${free ? `, ${free} free today` : ''}.`
  // Dots under pills; pills in the order they pop in.
  const dots = points.filter((p) => !pills.has(p.space.id))
  const shown = points.filter((p) => pills.has(p.space.id))
  const pop = (i: number) =>
    reduced ? { initial: false as const } : { initial: { opacity: 0, scale: 0.6 }, animate: { opacity: 1, scale: 1 }, transition: { delay: 0.12 + i * 0.04, duration: 0.24 } }

  return (
    <motion.button
      type="button"
      whileTap={press}
      transition={spring.snappy}
      onClick={onOpen}
      aria-label={label}
      data-map-card=""
      className="focus-ring mt-3 block w-full overflow-hidden rounded-card border border-line bg-white text-left shadow-1"
    >
      <span ref={area} aria-hidden="true" className="relative block aspect-[356/132] w-full overflow-hidden bg-cloud">
        <img src={`./map/preview-${theme}.webp`} alt="" decoding="async" className="absolute inset-0 size-full object-cover" />

        {dots.map((p, i) => (
          <motion.span
            key={p.space.id}
            {...pop(i)}
            className={`absolute block size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-1 ${isLicensed(p.space) ? 'bg-ink' : 'bg-slate'}`}
            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
          />
        ))}
        {shown.map((p, i) => {
          const w = pillWidth(p.space, price(p.space))
          const at = clampPill(p.x, p.y, w, width)
          return (
            <motion.span
              key={p.space.id}
              {...pop(dots.length + i)}
              className={`absolute inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full bg-white px-2.5 text-[13px] font-bold tabular-nums text-ink shadow-2 ${p.space.freeToday ? 'border border-accent' : 'border border-line'}`}
              style={{ left: at.left - w / 2, top: at.top - PILL_H / 2, height: PILL_H, minWidth: w }}
            >
              {p.space.freeToday && <span className="size-2 rounded-full bg-[var(--sr-mint)]" />}
              {price(p.space)}
            </motion.span>
          )
        })}

        {(Object.keys(edges) as Edge[]).map((e) => {
          const { n, at } = edges[e]
          if (!n) return null
          const along = `${Math.min(80, Math.max(e === 'down' ? 42 : 20, at * 100))}%`
          const pos =
            e === 'up' ? { top: 4, left: along } : e === 'down' ? { bottom: 4, left: along } : e === 'left' ? { left: 4, top: along } : { right: 4, top: along }
          return (
            <span
              key={e}
              className={`absolute inline-flex h-6 items-center rounded-full bg-white/90 px-2 text-[12px] font-semibold text-slate shadow-1 ${e === 'up' || e === 'down' ? '-translate-x-1/2' : '-translate-y-1/2'}`}
              style={pos}
            >
              {ARROW[e]} {n} more
            </span>
          )
        })}

        {free > 0 && (
          <span className="absolute left-2 top-2 inline-flex h-7 items-center gap-1.5 rounded-full bg-white px-2.5 text-[13px] font-semibold text-ink shadow-1">
            <span className="relative grid size-2.5 place-items-center">
              {!reduced && (
                <motion.span
                  className="absolute inset-0 rounded-full bg-[var(--sr-mint)]"
                  initial={{ opacity: 0.7, scale: 1 }}
                  animate={{ opacity: 0, scale: 2.4 }}
                  transition={{ duration: 0.6, delay: 0.2 }}
                />
              )}
              <span className="size-2.5 rounded-full bg-[var(--sr-mint)]" />
            </span>
            {free} free today
          </span>
        )}

        <span className="absolute bottom-0 left-0 rounded-tr-[6px] bg-white/80 px-1.5 text-[10px] leading-4 text-slate">© OpenStreetMap</span>
      </span>

      <span aria-hidden="true" className="flex min-h-[52px] items-center gap-3 py-2 pl-3.5 pr-2">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-semibold leading-5 text-ink">{countLine(total, filtered)}</span>
          <span className="block truncate text-[14px] leading-5 text-slate">{CITIES}</span>
        </span>
        <span className="inline-flex h-9 shrink-0 items-center rounded-full bg-ink px-4 text-[15px] font-semibold text-cloud">Open map ›</span>
      </span>
    </motion.button>
  )
}

/** The slim map bar above the tab bar once the card has scrolled away. Replaces the floating Map pill. */
export function MapDock({ spaces, shown, theme, reduced, onOpen }: { spaces: Space[]; shown: boolean; theme: 'light' | 'dark'; reduced: boolean; onOpen: () => void }) {
  const total = spaces.length
  const free = freeTodayCount(spaces)
  return (
    <div className="pointer-events-none sticky z-20 mt-6 h-14 px-2" style={{ bottom: 'calc(var(--safe-bottom) + 8px)' }}>
      <AnimatePresence initial={false}>
        {shown && (
          <motion.button
            type="button"
            data-map-dock=""
            whileTap={press}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            transition={{ duration: 0.18 }}
            onClick={onOpen}
            aria-label={`Open the map, ${total} ${total === 1 ? 'space' : 'spaces'}`}
            className="focus-ring pointer-events-auto flex h-14 w-full items-center gap-3 rounded-full border border-line bg-white pl-1.5 pr-1.5 text-left shadow-2"
          >
            <span aria-hidden="true" className="relative block h-11 w-[76px] shrink-0 overflow-hidden rounded-full bg-cloud">
              <img
                src={`./map/preview-${theme}.webp`}
                alt=""
                decoding="async"
                className="absolute inset-0 size-full scale-[1.9] object-cover"
                style={{ objectPosition: '62% 67%', transformOrigin: '70% 70%' }}
              />
            </span>
            <span aria-hidden="true" className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-semibold leading-5 text-ink">
                Map · {total} {total === 1 ? 'space' : 'spaces'}
              </span>
              {free > 0 && (
                <span className="flex items-center gap-1.5 text-[14px] leading-5 text-slate">
                  <span className="size-2 rounded-full bg-[var(--sr-mint)]" />
                  {free} free today
                </span>
              )}
            </span>
            <span aria-hidden="true" className="inline-flex h-11 shrink-0 items-center rounded-full bg-ink px-5 text-[15px] font-semibold text-cloud">
              Open ›
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}
