import { motion } from 'motion/react'
import { EVENT_TYPE_LABEL, type EventType } from '../../config/business'
import type { BriefChip, BriefChipKey } from '../../lib/briefChips'
import { briefStatus } from '../../lib/briefChips'
import { EVENT_EMOJI } from '../../lib/emoji'
import { press, spring } from '../../lib/motion'
import Emoji from '../ui/Emoji'
import GhostChip from '../ui/GhostChip'

/** The filled Event chip shows its event's emoji (benchmark R3); other chips stay text-only. */
const LABEL_TO_EVENT = new Map(Object.entries(EVENT_TYPE_LABEL).map(([k, v]) => [v, k as EventType]))
function chipEmoji(c: BriefChip): string | undefined {
  if (c.key !== 'event' || !c.value) return undefined
  const ev = LABEL_TO_EVENT.get(c.value)
  return ev ? (EVENT_EMOJI as Record<string, string>)[ev] : undefined
}

/**
 * Live chips under the Describe composer, in the fixed order Event · Guests · City · Budget · Hours
 * (+ When). Found = filled pill with a small mint check (tap to change), missing = dashed ghost chip
 * that opens the picker. A chip set by hand shows a pencil dot: later typing does not overwrite it.
 * New chips scale 0.92 → 1 and fade in 180 ms (CSS, keyed by value so a change replays it).
 * One polite status region tells screen readers what was understood.
 */
export default function LiveChips({
  chips,
  onPick,
  readOnly = false,
}: {
  chips: BriefChip[]
  onPick?: (key: BriefChipKey) => void
  readOnly?: boolean
}) {
  return (
    <div>
      <ul className="flex flex-wrap gap-2" aria-label="What we understood">
        {chips.map((c) =>
          c.value ? (
            <li key={c.key}>
              {readOnly || c.key === 'when' ? (
                <span key={c.value} className="d-chip-in inline-flex min-h-9 items-center gap-1.5 rounded-full bg-mint-tint px-3 text-[15px] font-semibold text-ink">
                  <Check />
                  <span>
                    <Emoji char={chipEmoji(c)} />
                    {c.value}
                  </span>
                </span>
              ) : (
                <motion.button
                  key={c.value}
                  type="button"
                  whileTap={press}
                  transition={spring.snappy}
                  onClick={() => onPick?.(c.key)}
                  aria-label={`${c.name}: ${c.value}${c.edited ? ', set by you' : ''}. Change`}
                  className="d-chip-in focus-ring relative inline-flex min-h-11 items-center gap-1.5 rounded-full border border-transparent bg-mint-tint px-4 text-[15px] font-semibold text-ink"
                >
                  <Check />
                  <span>
                    <Emoji char={chipEmoji(c)} />
                    {c.value}
                  </span>
                  {c.edited && (
                    <span aria-hidden="true" title="Set by you" className="ml-0.5 grid size-4 place-items-center rounded-full bg-ink text-cloud">
                      <svg width="9" height="9" viewBox="0 0 10 10">
                        <path d="M2 8l1-3 4-4 2 2-4 4-3 1z" fill="currentColor" />
                      </svg>
                    </span>
                  )}
                </motion.button>
              )}
            </li>
          ) : readOnly ? null : (
            <li key={c.key}>
              <GhostChip onClick={() => onPick?.(c.key)} className="d-chip-in">
                {c.name}
              </GhostChip>
            </li>
          ),
        )}
      </ul>
      <p role="status" aria-live="polite" className="sr-only">
        {briefStatus(chips)}
      </p>
    </div>
  )
}

function Check() {
  return (
    <span aria-hidden="true" className="grid size-4 place-items-center rounded-full bg-accent text-white dark:text-deep">
      <svg width="10" height="10" viewBox="0 0 14 14">
        <path d="M3 7.5l2.5 2.5L11 4.5" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}
