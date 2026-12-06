import { EVENT_TYPE_LABEL } from '../../config/business'
import { LEVEL_LABEL, permitLine, type DemandView } from '../../lib/demandRadar'
import { emojiFor } from '../../lib/emoji'
import Emoji from '../ui/Emoji'

/**
 * Demand Radar list (Pello comparison port 2, 6 Dec 2026): kinds of event renters nearby look for,
 * when, how many searched this week and whether a permit is needed. Rule-based on demo figures
 * (lib/demandRadar.ts). Permit lines are guidance; the Masa7a team confirms permits.
 */

const LEVEL_PILL = {
  high: 'bg-mint text-deep',
  rising: 'bg-accent-tint text-accent',
  steady: 'bg-ink/8 text-slate dark:bg-paper/12',
} as const

export default function DemandRadar({ views }: { views: DemandView[] }) {
  return (
    <ul className="card divide-y divide-line overflow-hidden">
      {views.map((v) => (
        <li key={v.event} className="px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 text-[17px] font-semibold leading-6 text-ink">
              <Emoji char={emojiFor('event', v.event)} />
              {EVENT_TYPE_LABEL[v.event]}
            </p>
            <span className={`mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-semibold leading-[18px] ${LEVEL_PILL[v.level]}`}>{LEVEL_LABEL[v.level]}</span>
          </div>
          <p className="text-[15px] leading-5 text-ink tabular-nums">
            {v.when} · {v.guests[0]}–{v.guests[1]} guests
          </p>
          <div className="mt-2 flex items-center gap-3">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
              <span className="block h-full rounded-full" style={{ width: `${Math.round(v.strength * 100)}%`, background: 'var(--sr-gradient-aurora)' }} />
            </span>
            <span className="shrink-0 text-[13px] leading-[18px] text-slate tabular-nums">{v.searches} searches</span>
          </div>
          <p className="mt-1 text-[13px] leading-[18px] text-slate">
            {v.why}.{' '}
            <span className={v.permit === 'gea' ? 'font-semibold text-ink' : ''}>{permitLine(v)}</span>
          </p>
        </li>
      ))}
    </ul>
  )
}

/** The footnote under every radar: where the numbers come from, and the permit guardrail. */
export const RADAR_FOOTNOTE =
  'Searches on Masa7a within 5 km in the last 7 days (demo figures). Public or ticketed events need a GEA permit; the Masa7a team confirms permits, this is not permit advice.'
