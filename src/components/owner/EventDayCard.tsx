import { EVENT_TYPE_LABEL } from '../../config/business'
import { postAccessDetails } from '../chat/entryPoints'
import { ACCESS_EMOJI, emojiFor, MOMENT_EMOJI, STATUS_EMOJI } from '../../lib/emoji'
import type { EventStep, EventStepKind, HostRequestView } from '../../lib/owner'
import Button from '../ui/Button'
import Emoji from '../ui/Emoji'
import { DateTile, dayShort, shortName, timeRange } from './HostUi'

/**
 * "Next event" on Today (WP-4): the owner's next confirmed booking within 7 days at one glance:
 * who arrives when (vendors, set-up, guests, the end, pack-down), how they get in, and a button
 * that sends the access details to the guest and the vendors (simulated: nothing leaves the phone).
 * Sending also posts a 🔑 access card into the owner's chats with the guest and each vendor (CH-G).
 * Tapping the header opens the booking.
 */

/** Event-day steps (EMOJI-SYSTEM.md §8: 🚚 on the way, 🚧 set-up, 🎉 guests, 🏁 done, 📦 packed down). */
const STEP: Record<EventStepKind, string> = {
  arrive: STATUS_EMOJI['on-the-way'],
  setup: STATUS_EMOJI['in-progress'],
  guests: MOMENT_EMOJI['event-starts'],
  end: STATUS_EMOJI.done,
  packed: STATUS_EMOJI['packed-down'],
}

export default function EventDayCard({
  r,
  steps,
  entrance,
  vendors = [],
  sent,
  onOpen,
  onSend,
}: {
  r: HostRequestView
  steps: EventStep[]
  entrance: string
  /** Names of the vendors coming (eventDayPlan), who get the access card in their chat too. */
  vendors?: readonly string[]
  sent: boolean
  onOpen: () => void
  onSend: () => void
}) {
  return (
    <section className="card overflow-hidden" aria-label={`Next event, ${dayShort(r.date)}`}>
      <button type="button" onClick={onOpen} className="focus-ring flex w-full items-center gap-3 p-4 text-left transition-colors active:bg-ink/5">
        <DateTile date={r.date} accent />
        <span className="min-w-0 flex-1">
          <span className="label block">Next event · {dayShort(r.date)}</span>
          <span className="mt-0.5 block truncate text-[17px] font-semibold leading-6 text-ink">
            <Emoji char={emojiFor('event', r.event)} />
            {EVENT_TYPE_LABEL[r.event]}
          </span>
          <span className="block truncate text-[15px] leading-5 text-slate tabular-nums">
            {shortName(r.guest.name)} · {r.guests} guests · {timeRange(r)}
          </span>
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0 text-slate">
          <path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <ol className="border-t border-line px-4 py-2" aria-label="Who arrives when">
        {steps.map((s, k) => (
          <li key={`${s.time}-${k}`} className="flex min-h-9 items-center gap-3 py-1">
            <span className="w-12 shrink-0 text-[15px] font-semibold text-ink tabular-nums">{s.time}</span>
            <span className={`min-w-0 flex-1 truncate text-[15px] leading-5 ${s.kind === 'guests' ? 'font-semibold text-ink' : 'text-ink'}`}>
              <Emoji char={STEP[s.kind]} />
              {s.label}
            </span>
          </li>
        ))}
      </ol>

      <div className="border-t border-line px-4 py-3">
        <p className="text-[13px] font-semibold text-slate">
          <Emoji char={ACCESS_EMOJI.entrance} />
          Entrance
        </p>
        <p className="mt-0.5 text-[15px] leading-5 text-ink">{entrance}</p>
      </div>

      <div className="px-4 pb-4">
        {sent ? (
          <p role="status" className="grid h-[52px] place-items-center rounded-full bg-mint-tint text-[17px] font-semibold text-ink">
            <span>
              <Emoji char={STATUS_EMOJI.confirmed} />
              Sent
            </span>
          </p>
        ) : (
          <Button
            variant="secondary"
            block
            onClick={() => {
              postAccessDetails(r, entrance, vendors)
              onSend()
            }}
          >
            <Emoji char={ACCESS_EMOJI.details} />
            Send access details
          </Button>
        )}
        <p className="mt-2 text-center text-[13px] leading-[18px] text-slate">Sent automatically 24 h before</p>
      </div>
    </section>
  )
}
