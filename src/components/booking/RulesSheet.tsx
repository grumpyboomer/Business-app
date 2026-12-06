import { PRO_DOCUMENTS, type PermitRoute, type ProDocumentsState } from '../../lib/bookingTrack'
import type { HouseRule } from '../../lib/checkout'
import { PERMIT_DISCLAIMER } from '../../lib/permits'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import Switch from '../ui/Switch'

const ROUTES: { id: PermitRoute; label: string; detail: string }[] = [
  { id: 'registered-organiser', label: 'We are a GEA-registered organiser', detail: 'You apply for the permit yourselves.' },
  { id: 'have-permit', label: 'We already have a permit', detail: 'Add the permit number before the event.' },
  { id: 'masa7a-support', label: 'Ask the Masa7a team for guidance', detail: 'We help with the steps. Authorities decide; nothing is guaranteed.' },
]

/**
 * House rules (BK-F, P1-2): the rules as a short read-only list, then ONE switch, "I agree to the
 * house rules", which agrees to all of them (the `ticked` record keeps one entry per rule, so the
 * Review page's "done" check is unchanged). Professional bookings also resolve their documents
 * here, and pick a permit route if public.
 */
export default function RulesSheet({
  open,
  onClose,
  rules,
  ticked,
  setTicked,
  isPro,
  needsPermit,
  docs,
  setDocs,
  permitRoute,
  setPermitRoute,
}: {
  open: boolean
  onClose: () => void
  rules: readonly HouseRule[]
  ticked: Record<string, boolean>
  setTicked: (t: Record<string, boolean>) => void
  isPro: boolean
  needsPermit: boolean
  docs: ProDocumentsState
  setDocs: (d: ProDocumentsState) => void
  permitRoute: PermitRoute
  setPermitRoute: (r: PermitRoute) => void
}) {
  const all = rules.every((r) => ticked[r.id])
  return (
    <Sheet open={open} onClose={onClose} title={isPro ? 'House rules and documents' : 'House rules'} detents={[0.9]} footer={<Button variant="primary" block onClick={onClose}>Done</Button>}>
      <div className="pb-2">
        <p className="text-[15px] text-slate">The host's {rules.length} rules for this space.</p>
        <ul className="mt-2 space-y-3">
          {rules.map((r) => (
            <li key={r.id} className="flex gap-3">
              <span aria-hidden className="mt-[9px] size-1.5 shrink-0 rounded-full bg-slate" />
              <span><span className="block font-semibold">{r.title}</span><span className="text-[14px] text-slate">{r.detail}</span></span>
            </li>
          ))}
        </ul>
        <div className="mt-3 border-t border-line">
          <Switch checked={all} onChange={(v) => setTicked(Object.fromEntries(rules.map((r) => [r.id, v])))} className="py-3">
            I agree to the house rules
          </Switch>
        </div>

        {isPro && (
          <section className="mt-5">
            <h3 className="label">Documents</h3>
            <p className="mt-1 text-[14px] text-slate">Attach the file now or send it before the deadline (14 days before the event).</p>
            <ul className="mt-2 space-y-2">
              {PRO_DOCUMENTS.map((d) => {
                const st = docs[d.id]
                return (
                  <li key={d.id} className={`rounded-card border p-3 ${st.mode === 'pending' ? 'border-line' : 'border-accent/45 bg-mint-tint'}`}>
                    <p className="font-semibold">{d.title}</p>
                    <p className="text-[14px] text-slate">
                      {st.mode === 'attached' ? `${st.fileName} attached` : st.mode === 'deadline' ? 'Will send before the deadline' : d.hint}
                    </p>
                    {st.mode === 'pending' && (
                      <div className="mt-2 flex gap-2">
                        <Button variant="secondary" className="min-h-11 !px-4 !py-2 text-[14px]" onClick={() => setDocs({ ...docs, [d.id]: { mode: 'attached', fileName: d.exampleFile, isExample: true } })}>Attach file</Button>
                        <Button variant="ghost" className="min-h-11 text-[14px]" onClick={() => setDocs({ ...docs, [d.id]: { mode: 'deadline' } })}>Send later</Button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {isPro && needsPermit && (
          <fieldset className="mt-5">
            <legend className="label">GEA permit route</legend>
            <div className="mt-2 space-y-2">
              {ROUTES.map((r) => (
                <label key={r.id} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-card border p-3 ${permitRoute === r.id ? 'border-accent bg-mint-tint' : 'border-line'}`}>
                  <input type="radio" name="permit-route" checked={permitRoute === r.id} onChange={() => setPermitRoute(r.id)} className="mt-1 size-5 accent-[var(--c-accent)]" />
                  <span><span className="block font-semibold">{r.label}</span><span className="text-[14px] text-slate">{r.detail}</span></span>
                </label>
              ))}
            </div>
            <p className="mt-2 text-[13px] text-slate">{PERMIT_DISCLAIMER}</p>
          </fieldset>
        )}
      </div>
    </Sheet>
  )
}
