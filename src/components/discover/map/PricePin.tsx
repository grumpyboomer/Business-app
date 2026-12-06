import type { Space } from '../../../data/types'
import { pinLabel, type PinState } from '../../../lib/exploreFilters'
import type { Criterion } from '../../../lib/match'
import { formatSAR } from '../../../lib/pricing'
import MatchRing from '../MatchRing'
import Icon from '../../ui/Icon'

/**
 * A price pin (spec §6, AC6–AC9): a button that reads "SAR 450". States differ by shape or glyph as
 * well as colour (WCAG 1.4.1): selected = ink fill and larger, viewed = grey fill with a dot,
 * saved = heart, soon = dashed outline and "Soon", match = a mini 4-part ring.
 * `compact` (pins overlapping at this zoom) shows a small dot. Its button is 44×44 (R7) but takes only
 * 24 px of layout (negative margin), so the marker stays centred on the spot and the dot looks the same.
 */
export default function PricePin({ space, state, criteria, compact, onSelect }: { space: Space; state: PinState; criteria?: Criterion[]; compact: boolean; onSelect: (id: string) => void }) {
  const price = formatSAR(space.pricePerHour)
  const label = pinLabel(space, state, price)
  const { kind } = state
  const sel = kind === 'selected'

  if (compact && !sel) {
    return (
      <button type="button" data-pin-button="" aria-label={label} onClick={() => onSelect(space.id)} className="focus-ring -m-2.5 grid size-11 place-items-center rounded-full">
        <span className={`block size-3 rounded-full border-2 border-white shadow-1 ${kind === 'soon' ? 'bg-slate' : kind === 'viewed' ? 'bg-slate/70' : 'bg-ink'}`} />
      </button>
    )
  }

  const look =
    sel
      ? 'bg-ink text-cloud outline-2 outline-white dark:outline-[#0B1240] scale-[1.15]'
      : kind === 'soon'
        ? 'border border-dashed border-slate bg-white/95 text-slate'
        : kind === 'viewed'
          ? 'border border-line bg-line text-ink/70'
          : 'border border-line bg-white text-ink'
  return (
    <button
      type="button"
      data-pin-button=""
      aria-label={label}
      aria-pressed={sel}
      onClick={() => onSelect(space.id)}
      className={`focus-ring d-pin relative inline-flex h-8 min-w-11 items-center gap-1 whitespace-nowrap rounded-full pr-2.5 text-[13px] font-bold tabular-nums shadow-2 before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] ${state.fit && criteria ? 'pl-1' : 'pl-2.5'} ${look}`}
    >
      {state.fit && criteria && <MatchRing criteria={criteria} size={22} className={sel ? 'rounded-full bg-white' : ''} />}
      {state.saved && (
        <Icon name="heart" fill size={12} className="text-accent" />
      )}
      {kind === 'soon' ? 'Soon' : price}
      {kind === 'viewed' && <span aria-hidden="true" className="size-1.5 rounded-full bg-slate" />}
    </button>
  )
}

/** Rough pin width for the overlap check (bold 13 px digits ≈ 7.6 px each). */
export function pinWidth(space: Space, state: PinState, withRing: boolean): number {
  const text = state.kind === 'soon' ? 'Soon' : formatSAR(space.pricePerHour)
  return 20 + text.length * 7.6 + (state.saved ? 16 : 0) + (withRing ? 26 : 0) + (state.kind === 'viewed' ? 10 : 0)
}
