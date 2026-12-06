import type { CompanyInfo } from '../../lib/bookingTrack'
import type { WaiverClause } from '../../lib/checkout'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import Switch from '../ui/Switch'

/**
 * The waivable clauses (BK-F, P1-3). Rules that are already in the House rules sheet (no
 * overnight stays) and the cancellation terms (always shown on Review and on the pass) are left
 * out, so no clause appears twice. What stays: the deposit hold, damage and liability.
 */
export const WAIVER_CLAUSE_IDS = ['deposit-damage', 'permit-responsibility'] as const
const TITLES: Record<string, string> = { 'deposit-damage': 'Deposit hold and damage', 'permit-responsibility': 'Liability and permits' }

export function waiverClauses(all: readonly WaiverClause[]): WaiverClause[] {
  return all.filter((c) => (WAIVER_CLAUSE_IDS as readonly string[]).includes(c.id)).map((c) => ({ ...c, title: TITLES[c.id] ?? c.title }))
}

/**
 * Agreement and waiver: the clauses as a short read-only list and ONE assent switch. Signing
 * itself happens in the Masa7a Pay sheet, where the demo OTP signs the waiver and authorises
 * payment in one go. Professional bookings confirm the signatory in the same switch.
 */
export default function WaiverSheet({
  open,
  onClose,
  clauses,
  ticked,
  setTicked,
  isPro,
  company,
  signatory,
  signatoryTitle,
  setSignatory,
  authorised,
  setAuthorised,
}: {
  open: boolean
  onClose: () => void
  clauses: readonly WaiverClause[]
  ticked: Record<string, boolean>
  setTicked: (t: Record<string, boolean>) => void
  isPro: boolean
  company: CompanyInfo | null
  signatory: string
  signatoryTitle: string
  setSignatory: (name: string, title: string) => void
  authorised: boolean
  setAuthorised: (v: boolean) => void
}) {
  const all = clauses.every((c) => ticked[c.id]) && (!isPro || authorised)
  const assent = (v: boolean) => {
    setTicked(Object.fromEntries(clauses.map((c) => [c.id, v])))
    if (isPro) setAuthorised(v)
  }
  return (
    <Sheet open={open} onClose={onClose} title="Agreement and waiver" detents={[0.9]} footer={<Button variant="primary" block onClick={onClose}>Done</Button>}>
      <div className="pb-2">
        <p className="text-[15px] text-slate">You sign with a code at payment.</p>
        <ul className="mt-2 space-y-3">
          {clauses.map((c) => (
            <li key={c.id} className="flex gap-3">
              <span aria-hidden className="mt-[9px] size-1.5 shrink-0 rounded-full bg-slate" />
              <span><span className="block font-semibold">{c.title}</span><span className="text-[14px] text-slate">{c.summary}</span></span>
            </li>
          ))}
        </ul>
        {isPro && (
          <section className="mt-4 space-y-2">
            <h3 className="label">Authorised signatory</h3>
            <div className="grid grid-cols-2 gap-2">
              <input aria-label="Signatory name" value={signatory} onChange={(e) => setSignatory(e.target.value, signatoryTitle)} className="input text-[16px]" />
              <input aria-label="Signatory title" value={signatoryTitle} onChange={(e) => setSignatory(signatory, e.target.value)} className="input text-[16px]" />
            </div>
          </section>
        )}
        <div className="mt-3 border-t border-line">
          <Switch
            checked={all}
            onChange={assent}
            description={isPro ? (company ? `And I am authorised to sign for ${company.name}` : 'Look up the company first') : undefined}
            className="py-3"
          >
            I accept the agreement and waiver
          </Switch>
        </div>
        <p className="mt-3 text-[13px] text-slate">Summary of the agreement for the alpha, not legal advice.</p>
      </div>
    </Sheet>
  )
}
