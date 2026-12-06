import { useState } from 'react'
import { getVendor, vendorName } from '../../data/vendors'
import { STATUS_EMOJI, VENDOR_EMOJI } from '../../lib/emoji'
import { formatSAR, withMargin } from '../../lib/pricing'
import { canAct, effectiveTimeline, hasTracker, orderRenterTotal, type VendorOrder } from '../../lib/vendorOrders'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import Emoji from '../ui/Emoji'
import { Fact, OrderPill, OrderTimeline, StepTracker, useVendorOrders } from './VendorUi'

/** The vendor's category emoji (its first type), decorative beside the name. */
const typeEmoji = (vendorId: string) => {
  const t = getVendor(vendorId)?.types[0]
  return t ? VENDOR_EMOJI[t] : undefined
}

/**
 * The renter's services on a booking pass: one row per vendor (type emoji and name on line 1, the
 * pill on line 2; "On the way · arrives HH:MM" while it travels), and a sheet with the tracker and
 * the event-day timeline (vendor arrives → set-up done → guests arrive → packed down). When a
 * vendor has sent a price, the renter accepts or declines it here.
 */
export default function BookingServices({ reference }: { reference: string }) {
  const { all, act } = useVendorOrders()
  const orders = all.filter((o) => o.bookingRef === reference)
  const [openId, setOpenId] = useState<string | null>(null)
  const open = orders.find((o) => o.id === openId) ?? null
  if (!orders.length) return null

  return (
    <div className="mx-auto mt-6 max-w-[343px] px-4 min-[400px]:px-0">
      <h2 className="label">Your services</h2>
      <ul className="mt-2 divide-y divide-line rounded-card border border-line bg-white">
        {orders.map((o) => (
          <li key={o.id}>
            <button type="button" onClick={() => setOpenId(o.id)} className="focus-ring pressable flex w-full items-start gap-3 p-4 text-left">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">
                  <Emoji char={typeEmoji(o.vendorId)} />
                  {vendorName(o.vendorId)}
                </span>
                <span className="block truncate text-[14px] text-slate">{o.lines.map((l) => l.label.split(' · ')[0].split(' × ')[0]).join(', ')}</span>
                {o.status === 'on-the-way' ? (
                  // While it travels, this line is the status (it replaces the pill, so "On the way" shows once).
                  <span className="mt-1.5 inline-flex items-center whitespace-nowrap rounded-full bg-mint-tint px-2.5 py-1 text-[13px] font-semibold leading-4 text-ink tabular-nums">
                    <Emoji char={STATUS_EMOJI['on-the-way']} size="pill" />
                    On the way · arrives {effectiveTimeline(o).vendorArrive}
                  </span>
                ) : (
                  <span className="mt-1.5 flex">
                    <OrderPill order={o} viewer="renter" />
                  </span>
                )}
              </span>
              <span className="shrink-0 text-[15px] font-semibold tabular-nums text-ink">{orderRenterTotal(o) ? formatSAR(orderRenterTotal(o)) : 'To be priced'}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[13px] text-slate">Each vendor’s visit is agreed with the host. You’ll see the set-up photo here on the day.</p>

      <Sheet open={!!open} onClose={() => setOpenId(null)} title={open ? vendorName(open.vendorId) : ''}>
        {open && <ServiceSheet order={open} onAct={(a) => act(open.id, a, 'renter')} />}
      </Sheet>
    </div>
  )
}

function ServiceSheet({ order, onAct }: { order: VendorOrder; onAct: (a: 'accept-price' | 'decline-price') => void }) {
  return (
    <div className="pb-3">
      <div className="flex">
        <OrderPill order={order} viewer="renter" />
      </div>
      {hasTracker(order) && <StepTracker order={order} className="mt-4" />}
      <div className="-mx-4 mt-2 divide-y divide-line">
        {order.lines.map((l, i) => (
          <Fact key={i} label={l.label}>
            {l.vendorCost === null ? 'To be priced' : formatSAR(withMargin(l.vendorCost))}
          </Fact>
        ))}
      </div>
      <h3 className="label mt-4">Event day</h3>
      <div className="mt-1">
        <OrderTimeline order={order} />
      </div>
      {order.proofPhoto && <img src={order.proofPhoto} alt="Set-up photo from the vendor" className="mt-4 aspect-[16/9] w-full rounded-card object-cover" />}
      {canAct(order, 'accept-price', 'renter') && (
        <div className="mt-4 space-y-2">
          <Button variant="primary" block onClick={() => onAct('accept-price')}>
            Accept {formatSAR(orderRenterTotal(order))}
          </Button>
          <Button variant="ghost" block onClick={() => onAct('decline-price')}>
            No thanks
          </Button>
        </div>
      )}
    </div>
  )
}
