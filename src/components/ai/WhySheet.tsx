import type { ReactNode } from 'react'
import Sheet from '../shell/Sheet'
import Icon from '../ui/Icon'
import AiTag from './AiTag'
import { SparkleText } from './Sparkle'

/**
 * "Why?" for every AI output (match card, price suggestion, set-up preview, assistant answer).
 * Shared contract (docs/iphone/OWNERSHIP.md):
 *
 *   <WhySheet open={open} onClose={close} title="Why this space"
 *     summary="Fits 3 of 4 of your details."
 *     rows={[{ label: 'Holds 80 guests', met: true }, { label: 'Within SAR 4,000', met: false, detail: 'Over by SAR 450' }]}
 *     groups={[{ title: 'Your must-haves', rows: [{ label: 'Prayer space', met: true }] }]} />
 *
 * `groups` (optional, 6 Dec, UI-14) sit under their own heading after the main rows and are not
 * counted in "Met n of m", so the count matches the match ring.
 */
export interface WhyRow {
  label: string
  met: boolean
  /** Short extra line, e.g. "Over by SAR 450". */
  detail?: string
}

export interface WhyGroup {
  title: string
  rows: readonly WhyRow[]
}

export interface WhySheetProps {
  open: boolean
  onClose: () => void
  title?: string
  /** One plain sentence above the rows. */
  summary?: string
  rows: readonly WhyRow[]
  /** Extra rows under their own heading (e.g. must-haves); not counted in "Met n of m". */
  groups?: readonly WhyGroup[]
  /** Replaces the default honesty note. Keep it honest: rule-based, can be wrong. */
  note?: ReactNode
}

export default function WhySheet({ open, onClose, title = 'Why?', summary, rows, groups, note }: WhySheetProps) {
  const met = rows.filter((r) => r.met).length
  return (
    <Sheet open={open} onClose={onClose} title={title} accessory={<AiTag />}>
      {summary && <p className="text-[17px] leading-6 text-ink">{summary}</p>}
      <p className="label mt-3">
        Met {met} of {rows.length}
      </p>
      <WhyList rows={rows} />
      {groups
        ?.filter((g) => g.rows.length > 0)
        .map((g) => (
          <section key={g.title} aria-label={g.title}>
            <h3 className="label mt-4">{g.title}</h3>
            <WhyList rows={g.rows} />
          </section>
        ))}
      <p className="caption mt-3">{note ?? 'Rule-based in this alpha. It can be wrong. The Masa7a team checks every booking.'}</p>
    </Sheet>
  )
}

function WhyList({ rows }: { rows: readonly WhyRow[] }) {
  return (
    <ul className="mt-2 divide-y divide-line">
      {rows.map((r) => (
        <li key={r.label} className="flex items-start gap-3 py-3">
          <span
            aria-hidden="true"
            className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${r.met ? 'bg-mint text-deep' : 'border-2 border-slate/50'}`}
          >
            {r.met && <Icon name="check" size={14} />}
          </span>
          <span className="flex-1">
            <span className="sr-only">{r.met ? 'Met: ' : 'Not met: '}</span>
            <span className="font-semibold text-ink">
              <SparkleText text={r.label} />
            </span>
            {r.detail && <span className="block text-[15px] leading-5 text-slate">{r.detail}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}
