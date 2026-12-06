import { CANCELLATION_TERMS, DEPOSIT_RELEASE_DAYS, RENTER_SERVICE_FEE_RATE, VAT_RATE } from '../../config/business'
import type { PriceBreakdown } from '../../lib/pricing'
import { formatSAR } from '../../lib/pricing'
import Sheet from '../shell/Sheet'

/** Price details as a bottom sheet (Airbnb "Price details"): lines, service fee, deposit hold, cancellation tiers. */
export default function PriceSheet({ open, onClose, breakdown }: { open: boolean; onClose: () => void; breakdown: PriceBreakdown | null }) {
  return (
    <Sheet open={open} onClose={onClose} title="Price details">
      {breakdown ? <PriceLines breakdown={breakdown} /> : <p className="text-slate">Choose a valid booking length to see the price.</p>}
    </Sheet>
  )
}

export function PriceLines({ breakdown }: { breakdown: PriceBreakdown }) {
  const row = 'flex items-baseline justify-between gap-4 py-2 [&>dd]:shrink-0 [&>dd]:whitespace-nowrap'
  return (
    <div>
      <dl className="text-[16px]">
        <div className={row}><dt>{breakdown.spaceLine.label}</dt><dd className="tabular-nums">{formatSAR(breakdown.spaceLine.amount)}</dd></div>
        {breakdown.addOnLines.map((l) => (
          <div key={l.id} className={row}>
            <dt className="min-w-0">{l.label}{l.detail && <span className="block text-[14px] text-slate">{l.detail}</span>}</dt>
            <dd className="tabular-nums">{formatSAR(l.amount)}</dd>
          </div>
        ))}
        {breakdown.quoteLines.map((l) => (
          <div key={l.id} className={row}><dt>{l.label}</dt><dd className="text-[14px] text-slate">Price within 24 h</dd></div>
        ))}
        <div className={row}><dt>Masa7a service fee ({Math.round(RENTER_SERVICE_FEE_RATE * 100)}% of the space)</dt><dd className="tabular-nums">{formatSAR(breakdown.serviceFee)}</dd></div>
        {breakdown.vat > 0 && <div className={row}><dt>VAT on the fee ({Math.round(VAT_RATE * 100)}%)</dt><dd className="tabular-nums">{formatSAR(breakdown.vat)}</dd></div>}
        <div className={`${row} mt-1 border-t border-line pt-3 font-semibold`}><dt>Total</dt><dd className="font-display text-[20px] tabular-nums">{formatSAR(breakdown.total)}</dd></div>
      </dl>
      {breakdown.request && (
        <p className="mt-3 rounded-chip bg-accent-tint px-4 py-3 text-[15px]">
          This booking is a request until the vendor sends a price. You accept or decline it on your booking page; nothing more is charged until you accept.
        </p>
      )}
      <div className="mt-3 rounded-chip bg-sky-tint px-4 py-3 text-[15px]">
        <p className="font-semibold">Deposit hold {formatSAR(breakdown.depositHold)}</p>
        <p className="text-slate">A hold on your card, not a charge. Released within {DEPOSIT_RELEASE_DAYS} days after clean check-out photos.</p>
      </div>
      <p className="label mt-5">Cancellation</p>
      <ul className="mt-2 space-y-1 text-[15px]">
        {CANCELLATION_TERMS.map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="text-accent">•</span>{t}</li>)}
      </ul>
      <p className="mt-4 text-[13px] text-slate">Payment is handled by a SAMA-licensed provider with split payouts to the owner. Masa7a only invoices its fee.</p>
    </div>
  )
}
