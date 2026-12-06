import { CITIES, COMING_LATER_EVENTS, EVENT_GROUPS, EVENT_TYPE_LABEL, type City, type EventType } from '../../config/business'
import type { BriefChipKey } from '../../lib/briefChips'
import { EVENT_EMOJI } from '../../lib/emoji'
import { formatSAR } from '../../lib/pricing'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import Chip from '../ui/Chip'
import Emoji from '../ui/Emoji'

/**
 * Picker for one brief detail, opened from a ghost chip ("+ Guests") or a found chip (to change
 * it). This is the clarifying question, never a blocker. What is picked here wins over the typed
 * sentence (effectiveBrief). In "step by step" mode the sheet walks through the missing details.
 */
export type PickedBrief = Partial<{ eventType: EventType; guests: number; city: City; budgetSAR: number; hours: number }>
type PickKey = Exclude<BriefChipKey, 'when'>

const GUESTS = [20, 40, 60, 80, 100, 150, 200]
const BUDGETS = [1500, 3000, 4000, 6000, 10000]
const HOURS = [2, 3, 4, 6, 8]

const TITLE: Record<PickKey, string> = {
  event: 'What are you planning?',
  guests: 'How many guests?',
  city: 'Which city?',
  budget: 'Budget for the space',
  hours: 'How many hours?',
}
const FIELD: Record<PickKey, keyof PickedBrief> = { event: 'eventType', guests: 'guests', city: 'city', budget: 'budgetSAR', hours: 'hours' }

export default function BriefPicker({
  pick,
  value,
  edited,
  step,
  onPick,
  onClear,
  onClose,
}: {
  pick: PickKey | null
  /** Current value of this detail (typed or picked). */
  value: unknown
  /** The current value was picked by hand (offer "Use what I typed"). */
  edited: boolean
  /** "2 of 4" when walking through the missing details. */
  step?: string
  onPick: (patch: PickedBrief) => void
  onClear: () => void
  onClose: () => void
}) {
  const key = pick ?? 'event'
  const set = <K extends keyof PickedBrief>(field: K, v: PickedBrief[K]) => onPick({ [field]: v } as PickedBrief)
  return (
    <Sheet
      open={pick !== null}
      onClose={onClose}
      title={TITLE[key]}
      accessory={step ? <span className="label">{step}</span> : undefined}
      footer={
        edited ? (
          <Button variant="ghost" block onClick={onClear} className="justify-center">
            Use what I typed instead
          </Button>
        ) : undefined
      }
    >
      {key === 'event' &&
        EVENT_GROUPS.map((g) => (
          <fieldset key={g.label} className="mb-4">
            <legend className="label mb-2">{g.label}</legend>
            <div className="flex flex-wrap gap-2">
              {g.events.map((t) => (
                <Chip key={t} selected={value === t} onClick={() => set('eventType', t)}>
                  <span>
                    <Emoji char={EVENT_EMOJI[t]} />
                    {EVENT_TYPE_LABEL[t]}
                  </span>
                </Chip>
              ))}
            </div>
          </fieldset>
        ))}
      {key === 'event' && (
        <p className="caption mb-2">
          Coming later:{' '}
          {COMING_LATER_EVENTS.map((e, i) => (
            <span key={e} className="whitespace-nowrap">
              <Emoji char={EVENT_EMOJI[e]} className="opacity-50" />
              {EVENT_TYPE_LABEL[e].toLowerCase()}
              {i < COMING_LATER_EVENTS.length - 1 ? ', ' : '.'}
            </span>
          ))}
        </p>
      )}
      {key === 'guests' && (
        <>
          <div className="flex flex-wrap gap-2">
            {GUESTS.map((g) => (
              <Chip key={g} selected={value === g} onClick={() => set('guests', g)}>
                {g === 200 ? '200+' : `About ${g}`}
              </Chip>
            ))}
          </div>
          <p className="caption mt-3">Personal bookings hold up to 150 guests. Bigger or public events move to the Professional track.</p>
        </>
      )}
      {key === 'city' && (
        <>
          <div className="flex flex-wrap gap-2">
            {CITIES.map((c) => (
              <Chip key={c} selected={value === c} onClick={() => set('city', c)}>
                {c}
              </Chip>
            ))}
          </div>
          <p className="caption mt-3">Launch cities in the Eastern Province.</p>
        </>
      )}
      {key === 'budget' && (
        <>
          <div className="flex flex-wrap gap-2">
            {BUDGETS.map((b) => (
              <Chip key={b} selected={value === b} onClick={() => set('budgetSAR', b)}>
                Up to {formatSAR(b)}
              </Chip>
            ))}
          </div>
          <p className="caption mt-3">For the space, incl. the 5% service fee. Add-ons come later.</p>
        </>
      )}
      {key === 'hours' && (
        <>
          <div className="flex flex-wrap gap-2">
            {HOURS.map((h) => (
              <Chip key={h} selected={value === h} onClick={() => set('hours', h)}>
                {h} hours
              </Chip>
            ))}
          </div>
          <p className="caption mt-3">Day and evening bookings only. No overnight stays.</p>
        </>
      )}
      <div className="h-2" aria-hidden="true" />
    </Sheet>
  )
}

export { FIELD as PICK_FIELD }
export type { PickKey }
