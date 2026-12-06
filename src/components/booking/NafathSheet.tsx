import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PERSONAL_MAX_GUESTS } from '../../config/business'
import { DEFAULT_EXAMPLE_CR, EXAMPLE_NAFATH_PERSONAL, EXAMPLE_NAFATH_SIGNATORY, lookupExampleCR, type CompanyInfo } from '../../lib/bookingTrack'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import Switch from '../ui/Switch'

export type NafathStage = 'consent' | 'match' | 'expired' | 'verified'

/**
 * Identity · Nafath (demo) (E §7 row 3). PDPL consent comes first (legal check: consent before
 * sign-in), then a number-match screen like the real Nafath app: a big number, a 60 s ring, and
 * an approval after 2 s labelled "Simulated Nafath approval". The Professional track adds the
 * Wathq CR lookup (mocked) in the same sheet. Personal confirms the gathering stays private.
 */
export default function NafathSheet({
  open,
  onClose,
  isPro,
  stage,
  setStage,
  consent,
  setConsent,
  onApproved,
  company,
  setCompany,
  privateOk,
  setPrivateOk,
}: {
  open: boolean
  onClose: () => void
  isPro: boolean
  stage: NafathStage
  setStage: (s: NafathStage) => void
  consent: boolean
  setConsent: (v: boolean) => void
  onApproved: () => void
  company: CompanyInfo | null
  setCompany: (c: CompanyInfo) => void
  privateOk: boolean
  setPrivateOk: (v: boolean) => void
}) {
  const who = isPro ? EXAMPLE_NAFATH_SIGNATORY : EXAMPLE_NAFATH_PERSONAL
  const done = stage === 'verified' && (isPro ? Boolean(company) : privateOk)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Identity · Nafath (demo)"
      footer={
        stage === 'consent' ? (
          <Button variant="primary" block disabled={!consent} onClick={() => setStage('match')}>Send Nafath request</Button>
        ) : stage === 'verified' ? (
          <Button variant="primary" block disabled={!done} onClick={onClose}>Done</Button>
        ) : undefined
      }
    >
      {stage === 'consent' && (
        <div className="space-y-4 pb-2">
          <p className="text-[16px]">Before you sign in, here is what Masa7a reads from Nafath for this booking:</p>
          <ul className="space-y-1.5 rounded-card bg-cloud p-4 text-[15px]">
            <li>• Full name</li>
            <li>• Masked national ID (last 2 digits)</li>
            <li>• Age check: 18 or older</li>
            <li>• Mobile number, for the signing code</li>
            {isPro && <li>• Your role on the company's Commercial Registration</li>}
          </ul>
          <Switch checked={consent} onChange={setConsent} description={<>Under the PDPL, for this booking only. <Link to="/privacy" className="font-semibold text-accent underline">Privacy notice</Link></>}>
            I agree to share these details
          </Switch>
          <p className="text-[13px] text-slate">Demo: no real Nafath request is sent and no data leaves this device.</p>
        </div>
      )}

      {(stage === 'match' || stage === 'expired') && (
        <NumberMatch code={who.code} expired={stage === 'expired'} onApproved={onApproved} onExpire={() => setStage('expired')} onRetry={() => setStage('match')} />
      )}

      {stage === 'verified' && (
        <div className="space-y-4 pb-2">
          <div className="rounded-card border border-accent/45 bg-mint-tint p-4">
            <p className="font-semibold">Verified · {who.name} · 18+ (demo)</p>
            <p className="text-[15px] text-slate">ID {who.idMasked} · simulated Nafath approval</p>
          </div>
          {isPro ? <CompanyLookup company={company} setCompany={setCompany} /> : (
            <Switch checked={privateOk} onChange={setPrivateOk} description={`No tickets, not open to the public, up to ${PERSONAL_MAX_GUESTS} guests.`}>
              This is a private gathering
            </Switch>
          )}
        </div>
      )}
    </Sheet>
  )
}

/** The Nafath number-match screen: "47", a 60 s ring, auto-approval after 2 s (simulated). */
function NumberMatch({ code, expired, onApproved, onExpire, onRetry }: { code: string; expired: boolean; onApproved: () => void; onExpire: () => void; onRetry: () => void }) {
  const left = useMotionValue(60)
  const dash = useTransform(left, (s) => `${(s / 60) * 100} 100`)
  const [secs, setSecs] = useState(60)
  useEffect(() => {
    if (expired) return
    left.set(60)
    const ring = animate(left, 0, { duration: 60, ease: 'linear', onUpdate: (v) => setSecs(Math.ceil(v)), onComplete: onExpire })
    const approve = window.setTimeout(onApproved, 2000)
    return () => {
      ring.stop()
      window.clearTimeout(approve)
    }
  }, [expired]) // eslint-disable-line react-hooks/exhaustive-deps

  if (expired) {
    return (
      <div className="space-y-4 py-4 text-center" role="alert">
        <p className="font-display text-[22px] font-semibold">The request expired</p>
        <p className="text-slate">Nafath requests last 60 seconds. Send a new one.</p>
        <Button variant="secondary" onClick={onRetry}>Try again</Button>
      </div>
    )
  }
  return (
    <div className="flex flex-col items-center gap-3 py-3 text-center">
      <p className="text-[16px]">Open Nafath and choose this number</p>
      <div className="relative size-36">
        <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle cx="60" cy="60" r="54" fill="none" stroke="var(--c-line)" strokeWidth="6" />
          <motion.circle cx="60" cy="60" r="54" fill="none" stroke="var(--c-accent)" strokeWidth="6" strokeLinecap="round" pathLength={100} style={{ strokeDasharray: dash }} />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-display text-[56px] font-bold tabular-nums text-ink">{code}</span>
      </div>
      <p className="text-[15px] tabular-nums text-slate" aria-live="polite">Waiting for approval · {secs} s</p>
      <p className="badge bg-line/70 text-ink">Nafath is simulated in the preview</p>
      <button type="button" onClick={onExpire} className="focus-ring min-h-11 rounded-full px-3 text-[13px] text-slate underline">Demo: let it expire</button>
    </div>
  )
}

function CompanyLookup({ company, setCompany }: { company: CompanyInfo | null; setCompany: (c: CompanyInfo) => void }) {
  const [cr, setCr] = useState(company?.crNumber ?? '')
  const [error, setError] = useState<string | null>(null)
  const run = (raw: string) => {
    const res = lookupExampleCR(raw)
    if (!res.ok) return setError(res.message)
    setError(null)
    setCr(res.company.crNumber)
    setCompany(res.company)
  }
  return (
    <div>
      <label htmlFor="cr" className="label">Commercial Registration (Wathq lookup, demo)</label>
      <div className="mt-2 flex gap-2">
        <input id="cr" inputMode="numeric" value={cr} onChange={(e) => setCr(e.target.value)} placeholder="10-digit CR" className="input text-[17px]" />
        <Button variant="secondary" onClick={() => run(cr)}>Look up</Button>
      </div>
      <Button variant="link" onClick={() => run(DEFAULT_EXAMPLE_CR)} className="mt-1 !px-1 text-[15px]">Use my saved company</Button>
      {error && <p className="text-[15px] font-semibold text-danger" role="alert">{error}</p>}
      {company && (
        <dl className="mt-2 grid grid-cols-2 gap-2 rounded-card border border-line bg-white p-4 text-[15px]">
          <div className="col-span-2"><dt className="label !text-[11px]">Company</dt><dd className="font-semibold">{company.name}</dd></div>
          <div><dt className="label !text-[11px]">VAT</dt><dd className="tabular-nums">{company.vatNumber}</dd></div>
          <div><dt className="label !text-[11px]">Status</dt><dd>{company.status} · until {company.expiry}</dd></div>
          <div className="col-span-2"><dt className="label !text-[11px]">Signatory</dt><dd>{company.signatory}</dd></div>
        </dl>
      )}
    </div>
  )
}
