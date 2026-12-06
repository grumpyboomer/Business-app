import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Group, Row as ListRow } from '../owner/OwnerUi'
import Switch from '../ui/Switch'
import Emoji from '../ui/Emoji'
import { DEMO_VENDOR_ID, getVendor } from '../../data/vendors'
import { STATUS_EMOJI } from '../../lib/emoji'
import { formatSAR } from '../../lib/pricing'
import { orderVendorTotal } from '../../lib/vendorOrders'
import { todayIso } from '../owner/HostUi'
import { useJourney } from '../../state/JourneyContext'

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** "Sat–Thu" for a run of days in the Saudi week (Saturday first), or a list. */
export function dayRange(days: number[]): string {
  const week = [6, 0, 1, 2, 3, 4, 5]
  const on = week.filter((d) => days.includes(d))
  if (!on.length) return 'Closed'
  const start = week.indexOf(on[0])
  const contiguous = on.every((d, i) => week.indexOf(d) === start + i)
  return contiguous && on.length > 2 ? `${DAY[on[0]]}–${DAY[on[on.length - 1]]}` : on.map((d) => DAY[d]).join(', ')
}

const NOTIFY = ['New orders', 'Host replies', 'Payouts', 'Reminders on event day'] as const

/**
 * The vendor's rows on Account (/vendor/account): pause, the business Masa7a checked, payouts,
 * hours, cities and notifications. Pages/account/Account.tsx imports this (the PM swaps the import).
 * The vendor is fictional (Dana Print House).
 */
export default function VendorAccountRows() {
  const v = getVendor(DEMO_VENDOR_ID)!
  const navigate = useNavigate()
  const { state, dispatch } = useJourney()
  const paused = state.vendor.paused
  // Notification choices are kept for this visit only (no push in the demo).
  const [notify, setNotify] = useState<Record<(typeof NOTIFY)[number], boolean>>({ 'New orders': true, 'Host replies': true, Payouts: true, 'Reminders on event day': true })
  // Earnings left the tab bar for Chat (5 Dec 2026): this row and the Today card lead to it.
  const month = todayIso(new Date()).slice(0, 7)
  const monthTotal = state.vendor.orders
    .filter((o) => o.vendorId === DEMO_VENDOR_ID && o.date.startsWith(month) && o.status !== 'cancelled' && o.status !== 'declined')
    .reduce((t, o) => t + orderVendorTotal(o), 0)
  const checks = [v.verified.commercialRegistration && 'Commercial registration', v.verified.vatRegistered && 'VAT', v.verified.insurance && 'Insurance', v.verified.municipalLicence && 'Municipal licence'].filter(Boolean)

  return (
    <>
      <Group title="Orders" footer={paused ? undefined : 'Pause when you’re fully booked. Orders you already have are not affected.'}>
        <div className="px-4 py-2">
          <Switch checked={paused} onChange={(on) => dispatch({ type: 'setVendorPaused', paused: on })}>
            <span className="text-[17px]">Pause new orders</span>
          </Switch>
        </div>
        {paused && (
          <p className="bg-wait-tint px-4 py-3 text-[15px] leading-5 text-ink" role="status">
            <Emoji char={STATUS_EMOJI.paused} />
            <strong>Paused</strong> · renters can’t add your items. Orders you already have are not affected.
          </p>
        )}
        <ListRow title="Catalogue" subtitle="Items, prices and notice" onClick={() => navigate('/vendor/catalogue')} />
      </Group>

      <Group title="Business" footer="Masa7a checks these before a vendor can take orders.">
        <ListRow title="Checked by Masa7a" subtitle={checks.join(' · ')} />
        <ListRow title="Rating" subtitle={`${v.rating} from ${v.reviewCount} orders · replies in about ${v.replyHours} h`} />
        <ListRow title="Cities served" subtitle={v.cities.join(', ')} />
        <ListRow title="Working hours" subtitle={`${dayRange(v.workingHours.days)} · ${v.workingHours.from}–${v.workingHours.to}`} />
      </Group>

      <Group title="Payouts" footer="Your full price, one working day after each event.">
        <ListRow title="Earnings" subtitle={`${formatSAR(monthTotal)} this month, earned and booked ahead`} onClick={() => navigate('/vendor/earnings')} />
        <ListRow title="Payout account" subtitle={`${v.payout.bank} ••${v.payout.ibanLast4}`} onClick={() => navigate('/vendor/earnings')} />
      </Group>

      <Group title="Notifications">
        {NOTIFY.map((k) => (
          <div key={k} className="px-4 py-2">
            <Switch checked={notify[k]} onChange={(on) => setNotify((n) => ({ ...n, [k]: on }))}>
              <span className="text-[17px]">{k}</span>
            </Switch>
          </div>
        ))}
      </Group>
    </>
  )
}
