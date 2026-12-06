import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { WORLDS, occasionsInWorld, type ChoiceGroupId, type OccasionId, type QuestionDef, type WorldId } from '../../config/occasions'
import type { AddOnTag, CatalogueItem } from '../../data/vendorTypes'
import { EVENT_EMOJI, VENDOR_EMOJI, type VendorEmojiKey } from '../../lib/emoji'
import { HOUSE_VENDOR_ID, getVendor, vendorName } from '../../data/vendors'
import { groupState, togglePick, type Answers, type ChoiceGroupView, type CheckResult, type FitWarning, type OfferedItem } from '../../lib/options'
import { defaultQty, formatSAR, itemPrice, qtyLabel, unitPriceLabel, withMargin, type Choices, type ItemLine } from '../../lib/pricing'
import { spring } from '../../lib/motion'
import { useReduceMotion } from '../shell/ReduceMotion'
import SegmentedControl from '../ui/SegmentedControl'
import Emoji from '../ui/Emoji'
import Icon from '../ui/Icon'
import { useAskSheet } from '../chat/AskSheet'
import Stepper from '../ui/Stepper'
import Switch from '../ui/Switch'

/**
 * The occasion-aware parts of the Plan sheet (4 Dec 2026, spec 04 §5a): the occasion chips,
 * the occasion's own questions, "pick N" groups, grouped add-ons with quantities, the checks and
 * the vendor fit warnings. Each part is a plain component; PlanSheet wires them to the draft.
 */

// ---------------------------------------------------------------------------
// Inline validation (BK-A, P0-1)
// ---------------------------------------------------------------------------

/**
 * The red inline message under a Plan sheet section that Continue found missing ("Pick a date").
 * Never mint, never an emoji: a warning icon and the words. The section heading points at it
 * with aria-describedby, so VoiceOver reads it when focus lands on the heading.
 */
export function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) return null
  return (
    <p id={id} className="mt-2 flex items-start gap-1.5 text-[15px] font-semibold leading-5 text-danger">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" className="mt-px shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 2.8 1.9 16.6h16.2L10 2.8Z" />
        <path d="M10 8v3.8M10 14.3h.01" />
      </svg>
      <span><span className="sr-only">Error: </span>{message}</span>
    </p>
  )
}

/** Where the Plan sheet's sections live, for the scroll-to-error (heading ids). */
export const groupSectionId = (id: ChoiceGroupId) => `plan-group-${id}`

// ---------------------------------------------------------------------------
// Occasion chips
// ---------------------------------------------------------------------------

export function OccasionPicker({
  value,
  allowed,
  onChange,
  error,
}: {
  value: OccasionId | null
  /** Occasion → offered at this space. */
  allowed: (id: OccasionId) => boolean
  onChange: (id: OccasionId) => void
  /** Inline message when Continue found no occasion. */
  error?: string | null
}) {
  const current = value ? WORLDS.find((w) => occasionsInWorld(w.id).some((o) => o.id === value))?.id : undefined
  // Worlds with at least one occasion the space offers (P1-6: never a row of disabled chips).
  const openWorlds = WORLDS.filter((w) => occasionsInWorld(w.id).some((o) => allowed(o.id)))
  const [world, setWorld] = useState<WorldId>(current ?? openWorlds[0]?.id ?? 'business')
  const list = occasionsInWorld(world).filter((o) => allowed(o.id))
  const row = useRef<HTMLDivElement>(null)
  // Keep the chosen chip in view (it can sit past the edge of the scrolling row).
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    const box = row.current
    if (el && box) box.scrollLeft = Math.max(0, el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2)
  }, [value, world])
  const label = value ? occasionsInWorld(current ?? 'business').find((o) => o.id === value)?.label ?? null : null
  const hosts = openWorlds.map((w) => w.label.toLowerCase())
  const hostsLine = hosts.length === 0 ? null : hosts.length === 1 ? hosts[0] : `${hosts.slice(0, -1).join(', ')} and ${hosts[hosts.length - 1]}`
  return (
    <section aria-labelledby="plan-occasion" className="scroll-mt-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="plan-occasion" tabIndex={-1} aria-describedby={error ? 'plan-occasion-error' : undefined} className="label outline-none">Occasion</h3>
        {label && <span className="text-[15px] font-semibold text-ink">{label}</span>}
      </div>
      {!value && <p className="mt-1 text-[15px] text-slate">What’s the occasion? We’ll show what fits.</p>}
      <FieldError id="plan-occasion-error" message={error ?? null} />
      <SegmentedControl
        label="World"
        className="mt-3 flex w-full"
        value={world}
        onChange={setWorld}
        options={WORLDS.map((w) => ({ value: w.id, label: w.label }))}
      />
      {list.length === 0 ? (
        <p className="mt-3 rounded-chip bg-cloud px-4 py-3 text-[15px] text-slate">
          {hostsLine ? `This space hosts ${hostsLine} events.` : 'This space has no occasions open yet.'}
        </p>
      ) : (
        <div ref={row} className="-mx-5 mt-3 flex snap-x scroll-px-5 gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain px-5 pb-1 [scrollbar-width:none]" role="group" aria-label="Occasion">
          {list.map((o) => {
            const on = o.id === value
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={on}
                onClick={() => onChange(o.id)}
                className={`focus-ring pressable flex min-h-11 shrink-0 snap-start items-center rounded-full border px-4 py-1 text-left leading-tight ${
                  on ? 'border-transparent bg-mint text-deep' : 'border-line bg-white text-ink'
                }`}
              >
                <Emoji char={EVENT_EMOJI[o.id]} />
                <span className="text-[15px] font-semibold">{o.label}</span>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------------

export function OccasionQuestions({ title, questions, answers, onAnswer, error }: { title: string; questions: QuestionDef[]; answers: Answers; onAnswer: (id: QuestionDef['id'], v: string | number | boolean | undefined) => void; error?: string | null }) {
  if (questions.length === 0) return null
  return (
    <section aria-labelledby="plan-questions" className="scroll-mt-3">
      <h3 id="plan-questions" tabIndex={-1} aria-describedby={error ? 'plan-questions-error' : undefined} className="label outline-none">{title}</h3>
      <FieldError id="plan-questions-error" message={error ?? null} />
      <div className="mt-2 space-y-4">
        {questions.map((q) => (
          <Question key={q.id} q={q} value={answers[q.id]} onChange={(v) => onAnswer(q.id, v)} />
        ))}
      </div>
    </section>
  )
}

function Question({ q, value, onChange }: { q: QuestionDef; value: Answers[QuestionDef['id']]; onChange: (v: string | number | boolean | undefined) => void }) {
  const id = useId()
  if (q.kind === 'switch') {
    return (
      <Switch checked={value === true} onChange={(v) => onChange(v)} description={q.help}>
        {q.label}
      </Switch>
    )
  }
  return (
    <div>
      <label htmlFor={id} className="block text-[15px] font-semibold text-ink">{q.label}{q.required ? '' : <span className="font-normal text-slate"> · optional</span>}</label>
      {q.kind === 'single' && (
        <div id={id} role="radiogroup" aria-label={q.label} className="mt-2 flex flex-wrap gap-2">
          {q.options!.map((o) => (
            <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}
              className={`focus-ring pressable min-h-11 rounded-full border px-4 text-[15px] font-semibold ${value === o.id ? 'border-transparent bg-mint text-deep' : 'border-line bg-white text-ink'}`}>
              {o.label}
            </button>
          ))}
        </div>
      )}
      {q.kind === 'text' && (
        <input id={id} type="text" value={typeof value === 'string' ? value : ''} placeholder={q.placeholder} onChange={(e) => onChange(e.target.value)}
          className="focus-ring mt-2 block h-12 w-full rounded-chip border border-line bg-white px-4 text-[16px] text-ink placeholder:text-slate/70" />
      )}
      {q.kind === 'number' && (
        <div className="mt-2 flex items-center gap-2">
          <QtyButton label={`Fewer: ${q.label}`} disabled={(Number(value) || 0) <= (q.min ?? 0)} onClick={() => onChange(Math.max(q.min ?? 0, (Number(value) || 0) - 1))}>−</QtyButton>
          <input id={id} type="number" inputMode="numeric" value={typeof value === 'number' ? value : ''} min={q.min} max={q.max} placeholder="0"
            onChange={(e) => onChange(e.target.value === '' ? undefined : Math.max(q.min ?? 0, Math.min(q.max ?? 999, Math.round(Number(e.target.value)))))}
            className="focus-ring h-11 w-20 rounded-chip border border-line bg-white text-center text-[16px] font-semibold tabular-nums text-ink" />
          <QtyButton label={`More: ${q.label}`} disabled={(Number(value) || 0) >= (q.max ?? 999)} onClick={() => onChange(Math.min(q.max ?? 999, (Number(value) || 0) + 1))}>+</QtyButton>
        </div>
      )}
      {q.kind === 'file' && (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => onChange(value ? undefined : 'logo.pdf')}
            className="focus-ring pressable min-h-11 rounded-full border border-dashed border-slate/60 bg-white px-4 text-[15px] font-semibold text-ink">
            {value ? 'Remove logo' : 'Add your logo'}
          </button>
          {value && <span className="text-[15px] text-ink">{String(value)} · attached</span>}
        </div>
      )}
      {q.help && q.kind !== 'single' && <p className="mt-1.5 text-[13px] text-slate">{q.help}</p>}
      {q.help && q.kind === 'single' && <p className="mt-1.5 text-[13px] text-slate">{q.help}</p>}
    </div>
  )
}

function QtyButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: string }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick}
      className="focus-ring pressable grid size-11 shrink-0 place-items-center rounded-full bg-mint-tint text-[20px] font-semibold text-ink disabled:opacity-35">
      {children}
    </button>
  )
}

// ---------------------------------------------------------------------------
// "Pick N" groups (AC5, AC6)
// ---------------------------------------------------------------------------

export function ChoiceGroups({ views, choices, guests, onChange, error, pausedVendorIds = [] }: { views: ChoiceGroupView[]; choices: Choices; guests: number | null; onChange: (id: ChoiceGroupId, picks: string[]) => void; error?: { groupId: ChoiceGroupId; message: string } | null; pausedVendorIds?: readonly string[] }) {
  if (views.length === 0) return null
  return (
    <>
      {views.map((v) => (
        <ChoiceGroupCard key={v.group.id} view={withPaused(v, pausedVendorIds, choices[v.group.id] ?? [])} picks={choices[v.group.id] ?? []} guests={guests} onChange={(p) => onChange(v.group.id, p)} error={error?.groupId === v.group.id ? error.message : null} />
      ))}
    </>
  )
}

/** A paused vendor's options can't be picked (vendor V1); a pick already made stays, flagged. */
function withPaused(v: ChoiceGroupView, paused: readonly string[], picks: readonly string[]): ChoiceGroupView {
  if (paused.length === 0) return v
  const blocked = { ...v.blocked }
  for (const o of v.group.options) if (o.vendorId && paused.includes(o.vendorId) && !picks.includes(o.id)) blocked[o.id] = PAUSED_NOTE
  return { ...v, blocked }
}

const PAUSED_NOTE = 'Not taking new orders right now'

function ChoiceGroupCard({ view, picks, guests, onChange, error }: { view: ChoiceGroupView; picks: string[]; guests: number | null; onChange: (p: string[]) => void; error: string | null }) {
  const { group, blocked } = view
  const reduced = useReduceMotion()
  const [full, setFull] = useState(0)
  const s = groupState(group, picks)
  const headId = groupSectionId(group.id)
  const errorId = `${headId}-error`
  const paid = group.includedPrice > 0
  // Paid groups are recommendations (P0-2): "Optional · SAR 1,800 for 1 pick". Free defining choices stay required.
  const included = paid
    ? group.includedUnit === 'person'
      ? `${formatSAR(withMargin(group.includedPrice))} per person${guests ? ` · ${formatSAR(withMargin(group.includedPrice * guests))} for ${guests}` : ''}`
      : `${formatSAR(withMargin(group.includedPrice))} for ${group.pickMin} ${group.pickMin === 1 ? 'pick' : 'picks'}`
    : group.pickMin > 0
      ? 'Included'
      : null
  const extra = group.extraPickPrice > 0 ? `each extra adds ${formatSAR(withMargin(group.extraPickPrice))}` : null
  const count = full ? `Up to ${group.pickMax}` : paid && s.picked === 0 ? 'None for now' : s.count
  return (
    <section aria-labelledby={headId} className="scroll-mt-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={headId} tabIndex={-1} aria-describedby={error ? errorId : undefined} className="label outline-none">{group.label}</h3>
        <motion.span
          key={full}
          aria-live="polite"
          animate={full && !reduced ? { x: [0, -6, 6, -4, 4, 0] } : undefined}
          transition={{ duration: 0.35 }}
          className="text-[13px] font-semibold tabular-nums text-slate"
        >
          {count}
        </motion.span>
      </div>
      <p className="mt-1 text-[13px] text-slate">{group.blurb}</p>
      <p className="mt-0.5 text-[13px] font-semibold text-ink">{[paid ? 'Optional' : null, included, extra].filter(Boolean).join(' · ')}</p>
      <FieldError id={errorId} message={error} />
      <div role="group" aria-labelledby={headId} className="mt-3 grid grid-cols-2 gap-2">
        {group.options.map((o) => {
          const on = picks.includes(o.id)
          const why = blocked[o.id]
          const descId = `${headId}-${o.id}`
          return (
            <button
              key={o.id}
              type="button"
              role="checkbox"
              aria-checked={on}
              aria-describedby={descId}
              disabled={Boolean(why)}
              onClick={() => {
                const next = togglePick(group, picks, o.id)
                if (next === null) setFull((n) => n + 1)
                else {
                  setFull(0)
                  onChange(next)
                }
              }}
              className={`focus-ring pressable relative flex min-h-[64px] flex-col items-start justify-center rounded-card border px-3 py-2 text-left leading-tight disabled:cursor-not-allowed ${
                on ? 'border-accent bg-mint-tint' : 'border-line bg-white disabled:opacity-45'
              }`}
            >
              <span className="pe-6 text-[15px] font-semibold text-ink">{o.label}</span>
              <span id={descId} className="mt-0.5 text-[12px] text-slate">{why ?? o.detail ?? (o.vendorId ? vendorName(o.vendorId) : '')}</span>
              <span aria-hidden="true" className={`absolute end-2.5 top-2.5 grid size-5 place-items-center rounded-full border-2 ${on ? 'border-accent bg-accent text-white' : 'border-line'}`}>
                {on && (
                  <svg width="10" height="10" viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                )}
              </span>
            </button>
          )
        })}
      </div>
      {s.hint && !error && <p className="mt-2 text-[14px] text-slate">{s.hint}</p>}
      {s.note && <p className="mt-2 text-[14px] text-slate">{s.note}</p>}
      {s.extras > 0 && group.extraPickPrice > 0 && (
        <p className="mt-2 text-[14px] text-ink">
          {s.extras === 1 ? 'Extra pick' : `${s.extras} extra picks`} · +{formatSAR(withMargin(group.extraPickPrice * s.extras))}
        </p>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// Add-ons (grouped catalogue items with quantities)
// ---------------------------------------------------------------------------

export function AddOnList({
  groups,
  items,
  policyNote,
  ctx,
  onChange,
  occasionShort,
  pausedVendorIds = [],
}: {
  groups: { label: string; tag?: AddOnTag; items: OfferedItem[] }[]
  items: ItemLine[]
  policyNote: string | null
  ctx: { unit: 'hour' | 'day'; quantity: number; guests: number | null }
  onChange: (items: ItemLine[]) => void
  occasionShort: string
  /** Vendors that paused new orders (vendor V1): their items are hidden unless already added, then flagged. */
  pausedVendorIds?: readonly string[]
}) {
  const [more, setMore] = useState(false)
  const ask = useAskSheet()
  const qtyOf = (id: string) => items.find((l) => l.itemId === id)?.qty ?? 0
  const isPaused = (o: OfferedItem) => pausedVendorIds.includes(o.item.vendorId)
  groups = groups
    .map((g) => ({ ...g, items: g.items.filter((o) => !isPaused(o) || qtyOf(o.item.id) > 0).map((o) => (isPaused(o) ? { ...o, unavailable: PAUSED_NOTE } : o)) }))
    .filter((g) => g.items.length > 0)
  const set = (item: CatalogueItem, qty: number) => {
    const rest = items.filter((l) => l.itemId !== item.id)
    onChange(qty > 0 ? [...rest, { itemId: item.id, qty }] : rest)
  }
  // Groups the occasion suggests (or with something already added) show first; the rest wait behind "More services".
  const main = groups.filter((g) => g.items.some((o) => o.suggested || qtyOf(o.item.id) > 0))
  const rest = groups.filter((g) => !main.includes(g))
  const shown = more || main.length === 0 ? groups : main
  const hiddenCount = rest.reduce((n, g) => n + g.items.length, 0)
  return (
    <section aria-labelledby="plan-addons">
      <h3 id="plan-addons" className="label">Services for your {occasionShort}</h3>
      <p className="mt-1 text-[13px] text-slate">From local vendors Masa7a checks. Each vendor confirms within 24 h.{policyNote ? ` ${policyNote}` : ''}</p>
      {groups.length === 0 && <p className="mt-3 rounded-chip bg-cloud px-4 py-3 text-[15px] text-slate">No services for this occasion at this space yet.</p>}
      <div className="mt-2 space-y-4">
        {shown.map((g) => (
          <div key={g.label}>
            <h4 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-slate">
              <Emoji char={g.tag && TAG_VENDOR[g.tag] ? VENDOR_EMOJI[TAG_VENDOR[g.tag]!] : undefined} />
              {g.label}
            </h4>
            <ul className="mt-1 divide-y divide-line">
              {g.items.map((o) => (
                <AddOnRow key={o.item.id} offered={o} qty={qtyOf(o.item.id)} ctx={ctx} onSet={(q) => set(o.item, q)} onAsk={() => ask.open({ kind: 'vendor', vendorId: o.item.vendorId, serviceLabel: o.item.name, serviceId: o.item.id })} />
              ))}
            </ul>
          </div>
        ))}
      </div>
      {!more && main.length > 0 && hiddenCount > 0 && (
        <button type="button" onClick={() => setMore(true)} className="focus-ring pressable mt-2 min-h-11 w-full rounded-full border border-line bg-white px-4 text-[15px] font-semibold text-ink">
          More services · {hiddenCount}
        </button>
      )}
      {ask.sheet}
    </section>
  )
}

/** Which vendor emoji marks an add-on group head (P1-7). Groups with no clear vendor type get none. */
const TAG_VENDOR: Partial<Record<AddOnTag, VendorEmojiKey>> = {
  identity: 'branding',
  gifts: 'decor',
  hospitality: 'coffee',
  meal: 'catering',
  snacks: 'catering',
  'av-basic': 'av',
  'av-stage': 'av',
  decor: 'flowers',
  seating: 'furniture',
  kids: 'entertainment',
  capture: 'photo-video',
  gear: 'lighting',
  care: 'cleaning',
  entertainment: 'entertainment',
}

function AddOnRow({ offered, qty, ctx, onSet, onAsk }: { offered: OfferedItem; qty: number; ctx: { unit: 'hour' | 'day'; quantity: number; guests: number | null }; onSet: (q: number) => void; onAsk: () => void }) {
  const { item, unavailable, suggested } = offered
  const on = qty > 0
  const price = on ? itemPrice(item, qty) : null
  const stepped = item.unit !== 'booking'
  const max = item.maxQty ?? (item.unit === 'hour' ? Math.max(1, ctx.unit === 'hour' ? ctx.quantity : 10 * ctx.quantity) : 500)
  const step = item.unit === 'person' && qty >= 20 ? 10 : 1
  const vendor = vendorName(item.vendorId)
  // CH-E: a question to the vendor before booking. Not for the host's own items or Masa7a's house services.
  const askable = item.vendorId !== 'host' && item.vendorId !== HOUSE_VENDOR_ID && getVendor(item.vendorId) !== undefined
  return (
    <li className={`flex items-start gap-3 py-3 ${unavailable ? 'opacity-55' : ''}`}>
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-6 text-ink">
          {item.name}
          {suggested && !on && <span className="ms-2 rounded-full bg-sky-tint px-2 py-0.5 align-middle text-[11px] font-bold uppercase tracking-[0.04em] text-ink">Suggested</span>}
        </p>
        <p className="text-[14px] leading-5 text-slate">{item.description}</p>
        <p className="text-[13px] leading-5 text-slate">{item.vendorId === 'host' ? 'From the host' : vendor} · {unitPriceLabel(item)}</p>
        {unavailable && <p className="mt-0.5 text-[13px] font-semibold text-ink">{unavailable}</p>}
        {item.vendorCost === null && !unavailable && (
          <p className="mt-0.5 text-[13px] text-ink">Priced by the vendor. Your booking becomes a request; the price arrives within 24 h.</p>
        )}
        {on && stepped && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {/* min 0: stepping below the first unit removes the item. */}
            <Stepper
              label={`${item.name} quantity`}
              size="sm"
              value={qty}
              min={0}
              max={max}
              step={step}
              onChange={onSet}
              format={(v) => `${qtyLabel(item.unit, v).replace('× ', '') || v}${item.unit === 'item' ? (v === 1 ? ' item' : ' items') : ''}`}
              className="[&_[role=spinbutton]]:min-w-[5.5rem]"
            />
            {item.maxQty && qty >= item.maxQty && <span className="text-[12px] text-slate">Up to {item.maxQty}; ask the vendor for more</span>}
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <button
          type="button"
          aria-pressed={on}
          disabled={Boolean(unavailable) && !on}
          onClick={() => onSet(on ? 0 : defaultQty(item, ctx))}
          className={`focus-ring pressable min-h-11 min-w-[72px] rounded-full border px-3 text-[15px] font-semibold disabled:cursor-not-allowed ${
            on ? 'border-transparent bg-mint text-deep' : 'border-line bg-white text-ink'
          }`}
        >
          {on ? 'Added' : 'Add'}
        </button>
        {on && <span className="text-[14px] font-semibold tabular-nums text-ink">{price === null ? 'Price later' : formatSAR(price)}</span>}
        {askable && (
          <button
            type="button"
            onClick={onAsk}
            aria-label={`Ask ${vendor} about ${item.name}`}
            className="focus-ring pressable inline-flex min-h-11 min-w-[72px] items-center justify-center gap-1.5 rounded-full px-3 text-[15px] font-semibold text-accent"
          >
            <Icon name="chat" size={20} />
            Ask
          </button>
        )}
      </div>
    </li>
  )
}

// ---------------------------------------------------------------------------
// Checks and vendor fit
// ---------------------------------------------------------------------------

export function ChecksList({ checks }: { checks: CheckResult[] }) {
  if (checks.length === 0) return null
  return (
    <section aria-labelledby="plan-checks">
      <h3 id="plan-checks" className="label">Before you pay</h3>
      <ul className="mt-2 space-y-2">
        {checks.map((c) => (
          <li key={c.id} className="flex items-start gap-3 text-[15px] leading-5">
            <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${c.ok ? 'bg-mint text-deep' : 'bg-accent-tint text-ink'}`} aria-hidden="true">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                {c.ok ? <path d="M3.5 8.5l3 3 6-6.5" /> : <path d="M8 3.5v5.5M8 12.5h.01" />}
              </svg>
            </span>
            <span className="text-ink"><span className="sr-only">{c.ok ? 'OK: ' : 'Check: '}</span>{c.message}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function FitWarnings({ warnings, staggerReason, onFix }: { warnings: FitWarning[]; staggerReason: string | null; onFix: (patch: FitWarning['fixes'][number]['patch']) => void }) {
  return (
    <AnimatePresence initial={false}>
      {(warnings.length > 0 || staggerReason) && (
        <motion.div key="fit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring.snappy} className="space-y-2">
          {warnings.map((w) => (
            <div key={`${w.vendorId}-${w.kind}`} role="status" className="rounded-chip border border-accent/40 bg-accent-tint px-4 py-3 text-[15px] leading-5 text-ink">
              <p>{w.message}</p>
              {w.fixes.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {w.fixes.map((f) => (
                    <button key={f.label} type="button" onClick={() => onFix(f.patch)} className="focus-ring pressable min-h-11 rounded-full border border-line bg-white px-4 text-[15px] font-semibold text-ink">
                      {f.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          {staggerReason && <p className="rounded-chip bg-sky-tint px-4 py-3 text-[14px] text-ink">{staggerReason}</p>}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
