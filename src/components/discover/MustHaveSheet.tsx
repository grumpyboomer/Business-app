import { useEffect, useState } from 'react'
import { AMENITY_EMOJI } from '../../lib/emoji'
import { NEED_FILTERS, meetsNeeds, type Match, type NeedFilter } from '../../lib/match'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import Chip from '../ui/Chip'
import Emoji from '../ui/Emoji'

/** Emoji for three needs only; separate areas and women-only stay text (benchmark §5). */
const NEED_EMOJI: Partial<Record<NeedFilter, string>> = {
  prayerSpace: AMENITY_EMOJI.prayer,
  eveningFriendly: AMENITY_EMOJI.evening,
  parking: AMENITY_EMOJI.parking,
}

/**
 * Must-have sheet (DECISION-BRIEF §3 b6; Saudi event needs from the Event Playbook). Toggle the
 * needs and see a live count BEFORE applying ("3 spaces have all of these"). Zero results offers
 * "Show all 4 matches instead", so there is never a dead end.
 */
export default function MustHaveSheet({
  open,
  onClose,
  applied,
  matches,
  onApply,
}: {
  open: boolean
  onClose: () => void
  applied: NeedFilter[]
  /** The matches before any must-have filter. */
  matches: Match[]
  onApply: (needs: NeedFilter[]) => void
}) {
  const [draft, setDraft] = useState<NeedFilter[]>(applied)
  useEffect(() => {
    if (open) setDraft(applied)
  }, [open, applied])

  const count = matches.filter((m) => meetsNeeds(m.space, draft)).length
  const none = draft.length > 0 && count === 0
  const toggle = (n: NeedFilter) => setDraft((d) => (d.includes(n) ? d.filter((x) => x !== n) : [...d, n]))
  const all = matches.length

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Must have"
      footer={
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => setDraft([])} disabled={draft.length === 0} className="min-h-[52px] shrink-0 px-3 disabled:opacity-40">
            Clear
          </Button>
          <Button variant="primary" block onClick={() => onApply(none ? [] : draft)} className="whitespace-nowrap px-4 text-[16px]">
            {none ? `Show all ${all} matches instead` : draft.length === 0 ? `Show all ${all} matches` : `Show ${count} ${count === 1 ? 'space' : 'spaces'}`}
          </Button>
        </div>
      }
    >
      <p className="text-[16px] leading-6 text-slate">Things that matter for events here. Only spaces that have all of them stay in the deck.</p>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Must have">
        {NEED_FILTERS.map(([need, label]) => (
          <Chip key={need} selected={draft.includes(need)} onClick={() => toggle(need)}>
            <span>
              <Emoji char={NEED_EMOJI[need]} />
              {label}
            </span>
          </Chip>
        ))}
      </div>
      <p role="status" aria-live="polite" className="mt-4 text-[16px] font-semibold text-ink">
        {draft.length === 0
          ? `${all} ${all === 1 ? 'match' : 'matches'}, nothing required yet`
          : none
            ? 'No space has all of these yet'
            : `${count} ${count === 1 ? 'space has' : 'spaces have'} all of these`}
      </p>
      <p className="caption mt-1">The owner confirms these before you book.</p>
      <div className="h-2" aria-hidden="true" />
    </Sheet>
  )
}
