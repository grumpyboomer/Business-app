import { useEffect, useRef } from 'react'
import type { Space } from '../../../data/types'
import { driveLabel, type DriveTime } from '../../../lib/geo'
import { isLicensed } from '../../../lib/licences'
import { formatSAR } from '../../../lib/pricing'
import SpaceImage from '../../SpaceImage'
import Icon from '../../ui/Icon'

/**
 * The card carousel over the map (spec AC10–AC13): one card per space in the list, snapping one at
 * a time. Swiping changes the selected pin; selecting a pin scrolls its card into the middle.
 * Each card opens the space; the heart saves it (the same shortlist as Matches).
 */
export default function MapCards({
  spaces,
  selectedId,
  reduced,
  savedIds,
  drive,
  onSelect,
  onOpen,
  onToggleSave,
}: {
  spaces: Space[]
  selectedId: string
  reduced: boolean
  savedIds: readonly string[]
  /** Drive time from the renter's shared location; null when they have not shared one (no distance then). */
  drive: ((s: Space) => DriveTime) | null
  onSelect: (id: string) => void
  onOpen: (s: Space) => void
  onToggleSave: (s: Space) => void
}) {
  const strip = useRef<HTMLUListElement>(null)
  // While we scroll to a card ourselves, the cards passing by must not change the selection. The
  // guard holds until that scroll has settled (scrollend, or no scroll event for 150 ms), not for a
  // fixed time: a long smooth scroll or a late re-centre used to outlive a 600 ms timer.
  const steering = useRef(false)
  const idle = useRef(0)
  const select = useRef(onSelect)
  useEffect(() => {
    select.current = onSelect
  }, [onSelect])
  // The cards' order changes as the map moves (cards in view first), so re-centre on that too.
  const order = spaces.map((s) => s.id).join(',')
  const centred = useRef<{ id: string; order: string } | null>(null)

  const settle = (ms: number) => {
    window.clearTimeout(idle.current)
    idle.current = window.setTimeout(() => (steering.current = false), ms)
  }

  useEffect(() => {
    const box = strip.current
    if (!box) return
    const onScroll = () => steering.current && settle(150)
    const onEnd = () => steering.current && settle(0)
    box.addEventListener('scroll', onScroll, { passive: true })
    box.addEventListener('scrollend', onEnd)
    return () => {
      box.removeEventListener('scroll', onScroll)
      box.removeEventListener('scrollend', onEnd)
      window.clearTimeout(idle.current)
    }
  }, [])

  useEffect(() => {
    const el = strip.current?.querySelector<HTMLElement>(`[data-card="${selectedId}"]`)
    const box = strip.current
    if (!el || !box) return
    // A new selection glides there; the same card after a re-order jumps, so nothing drifts.
    const reorderOnly = centred.current?.id === selectedId && centred.current.order !== order
    centred.current = { id: selectedId, order }
    const target = el.offsetLeft - (box.clientWidth - el.clientWidth) / 2
    if (Math.abs(box.scrollLeft - target) < 4) return
    steering.current = true
    settle(reduced || reorderOnly ? 200 : 1200) // a fallback if no scroll event arrives
    box.scrollTo({ left: target, behavior: reduced || reorderOnly ? 'instant' : 'smooth' })
  }, [selectedId, reduced, order])

  // The card in the middle is the selected one (AC11). Only a swipe changes the selection.
  useEffect(() => {
    const box = strip.current
    if (!box) return
    const io = new IntersectionObserver(
      (entries) => {
        if (steering.current) return
        const mid = entries.find((e) => e.isIntersecting && e.intersectionRatio > 0.75)
        const id = (mid?.target as HTMLElement | undefined)?.dataset.card
        if (id) select.current(id)
      },
      { root: box, threshold: [0.75] },
    )
    box.querySelectorAll('[data-card]').forEach((c) => io.observe(c))
    return () => io.disconnect()
  }, [order])

  return (
    <ul ref={strip} aria-label="Spaces on the map" className="d-row-x flex snap-x snap-mandatory gap-3 px-[6%] pb-1 [scrollbar-width:none]">
      {spaces.map((s, i) => {
        const soon = !isLicensed(s)
        const saved = savedIds.includes(s.id)
        const d = drive ? drive(s) : null
        return (
          <li key={s.id} data-card={s.id} className="w-[88%] shrink-0 snap-center snap-always" aria-current={s.id === selectedId ? 'true' : undefined}>
            <div className="relative flex h-[124px] overflow-hidden rounded-[20px] bg-white shadow-2">
              <button type="button" onClick={() => onOpen(s)} className="focus-ring flex min-w-0 flex-1 text-left" aria-label={`${s.name}, ${i + 1} of ${spaces.length}. Open space`}>
                <SpaceImage space={s} kind="empty" compact lazy className="h-full w-[34%] shrink-0" />
                <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 py-3 pl-3 pr-3">
                  <span className="block truncate font-semibold leading-5 text-ink">{s.name}</span>
                  <span className="block truncate text-[14px] leading-5 text-slate">
                    {s.district} · up to {s.capacity}
                  </span>
                  <span className="block text-[15px] leading-5 text-ink">
                    {soon ? (
                      <span className="text-slate">Coming soon · licence being checked</span>
                    ) : (
                      <>
                        <span className="font-semibold">{formatSAR(s.pricePerHour)}</span> an hour
                      </>
                    )}
                  </span>
                  {d && <span className="block truncate text-[13px] leading-5 text-slate">{driveLabel(d)}</span>}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onToggleSave(s)}
                aria-pressed={saved}
                aria-label={saved ? `Remove ${s.name} from saved` : `Save ${s.name}`}
                className="focus-ring pressable absolute left-0 top-0 grid size-11 place-items-center rounded-full"
              >
                <span className="grid size-8 place-items-center rounded-full bg-white/90 text-ink shadow-1 backdrop-blur dark:bg-[#161F5C]/85">
                <Icon name="heart" fill={saved} size={18} className="text-accent" />
                </span>
              </button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
