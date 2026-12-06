import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { dayShort, monthName, monthShort, todayIso } from '../../components/owner/HostUi'
import { Group, OwnerPage, Row } from '../../components/owner/OwnerUi'
import LargeTitle from '../../components/shell/LargeTitle'
import { usePageChrome } from '../../components/shell/PageChrome'
import Sheet from '../../components/shell/Sheet'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import { Fact, useVendorOrders } from '../../components/vendor/VendorUi'
import { getSpace } from '../../data/spaces'
import { DEMO_VENDOR_ID, getVendor } from '../../data/vendors'
import { formatSAR } from '../../lib/pricing'
import { occasionLabel, orderRenterTotal, orderVendorTotal, payoutState, type VendorOrder } from '../../lib/vendorOrders'

/** The last six months, oldest first ('YYYY-MM'). */
function lastMonths(today: string, n = 6): string[] {
  const [y, m] = today.split('-').map(Number)
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1))
    return d.toISOString().slice(0, 7)
  })
}

/**
 * Vendor Earnings (/vendor/earnings): on its way, paid so far, six months and every payout.
 * Masa7a pays the vendor's full price one working day after the event; the 20% margin is on the renter's side.
 */
export default function VendorEarnings() {
  usePageChrome({ title: 'Earnings' })
  const navigate = useNavigate()
  const { mine } = useVendorOrders()
  const vendor = getVendor(DEMO_VENDOR_ID)!
  const today = todayIso()
  const [picked, setPicked] = useState(today.slice(0, 7))
  const [openId, setOpenId] = useState<string | null>(null)

  const rows = mine
    .map((o) => ({ o, p: payoutState(o, today) }))
    .filter((r) => r.p.kind !== 'none')
    .sort((a, b) => (b.p.on ?? '').localeCompare(a.p.on ?? ''))
  const pending = rows.filter((r) => r.p.kind === 'pending')
  const paid = rows.filter((r) => r.p.kind === 'paid')
  const sum = (rs: typeof rows) => rs.reduce((t, r) => t + orderVendorTotal(r.o), 0)
  const nextPayout = [...pending].sort((a, b) => (a.p.on ?? '').localeCompare(b.p.on ?? ''))[0]?.p.on

  // Earned = done (paid or on its way); booked ahead = accepted and not done yet.
  const live = mine.filter((o) => o.status !== 'declined' && o.status !== 'cancelled' && o.status !== 'requested' && o.status !== 'quote-needed')
  const months = lastMonths(today).map((month) => {
    const inMonth = live.filter((o) => o.date.startsWith(month))
    const earned = inMonth.filter((o) => payoutState(o, today).kind !== 'none').reduce((t, o) => t + orderVendorTotal(o), 0)
    const booked = inMonth.filter((o) => payoutState(o, today).kind === 'none').reduce((t, o) => t + orderVendorTotal(o), 0)
    return { month, earned, booked, orders: inMonth.length }
  })
  const top = Math.max(1, ...months.map((m) => m.earned + m.booked))
  const shown = months.find((m) => m.month === picked) ?? months[months.length - 1]
  const open = rows.find((r) => r.o.id === openId) ?? null

  return (
    <section className="pb-8">
      <LargeTitle>Earnings</LargeTitle>
      <OwnerPage>
        <section className="card-dark mx-4 mt-2 p-4" style={{ background: 'var(--sr-bg-mint-glow)' }} aria-label="On its way to you">
          <p className="label !text-paper/75">On its way to you</p>
          {pending.length ? (
            <>
              <p className="font-display text-[40px] font-bold leading-[48px] tracking-[-0.02em] text-paper tabular-nums">{formatSAR(sum(pending))}</p>
              <p className="text-[15px] leading-5 text-paper/80">
                {nextPayout ? `Next payout ${dayShort(nextPayout)} · ` : ''}
                {vendor.payout.bank} ••{vendor.payout.ibanLast4}
              </p>
            </>
          ) : (
            <p className="mt-1 text-[17px] leading-6 text-paper">No payouts on the way yet · paid one working day after each job</p>
          )}
        </section>

        <section className="card mx-4 mt-4 p-4" aria-label="Paid so far">
          <p className="label">Paid so far</p>
          <p className="font-display text-[34px] font-bold leading-[42px] tracking-[-0.02em] text-ink tabular-nums">{formatSAR(sum(paid))}</p>
          <p className="text-[15px] leading-5 text-slate">
            {paid.length} order{paid.length === 1 ? '' : 's'} · your full price, no fee taken
          </p>
        </section>

        <section className="card mx-4 mt-4 p-4" aria-label="Earnings by month">
          <p className="label">{monthName(shown.month, true)}</p>
          <p className="font-display text-[28px] font-bold leading-9 tracking-[-0.02em] text-ink tabular-nums">{formatSAR(shown.earned + shown.booked)}</p>
          <p className="text-[15px] leading-5 text-slate tabular-nums">
            {shown.orders} order{shown.orders === 1 ? '' : 's'}
            {shown.booked > 0 ? ` · ${formatSAR(shown.earned)} earned, ${formatSAR(shown.booked)} booked ahead` : ''}
          </p>
          <div className="mt-4 flex h-32 items-end gap-2" role="group" aria-label="Pick a month">
            {months.map((m) => {
              const on = m.month === shown.month
              return (
                <button
                  key={m.month}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${monthName(m.month, true)}: ${formatSAR(m.earned + m.booked)}`}
                  onClick={() => setPicked(m.month)}
                  className="focus-ring flex h-full min-h-11 min-w-0 flex-1 flex-col items-center justify-end gap-1.5 rounded-[8px]"
                >
                  <span className="flex w-full flex-1 flex-col justify-end">
                    {m.booked > 0 && (
                      <span
                        className={`block w-full rounded-t-[8px] border-2 border-b-0 border-dashed ${on ? 'border-accent bg-accent/20' : 'border-ink/25'}`}
                        style={{ height: `${(m.booked / top) * 100}%` }}
                      />
                    )}
                    <span
                      className={`block w-full ${m.booked > 0 ? '' : 'rounded-t-[8px]'} rounded-b-[3px] ${on ? 'bg-accent' : 'bg-ink/15'}`}
                      style={{ height: `${Math.max(3, (m.earned / top) * 100)}%` }}
                    />
                  </span>
                  <span className={`text-[13px] font-semibold ${on ? 'text-ink' : 'text-slate'}`}>{monthShort(m.month)}</span>
                </button>
              )
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded-[3px] bg-accent" aria-hidden="true" />
              Earned
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded-[3px] border-2 border-dashed border-accent" aria-hidden="true" />
              Booked ahead
            </span>
          </div>
        </section>

        <Group title="Payouts" footer="Paid one working day after each event by Masa7a’s payment partner. Tap a payout for the breakdown.">
          {rows.length ? (
            rows.map(({ o, p }) => (
              <Row
                key={o.id}
                title={getSpace(o.spaceId)?.name ?? 'Space'}
                subtitle={`${occasionLabel(o)} · ${p.kind === 'paid' ? 'paid' : 'due'} ${p.on ? dayShort(p.on) : ''}`}
                trailing={<span className="font-semibold tabular-nums text-ink">{formatSAR(orderVendorTotal(o))}</span>}
                onClick={() => setOpenId(o.id)}
              />
            ))
          ) : (
            <EmptyState card={false} emoji="empty.earnings" title="No payouts yet" body="Finished orders are paid one working day after the event." />
          )}
        </Group>
      </OwnerPage>

      <Sheet
        open={!!open}
        onClose={() => setOpenId(null)}
        title={open ? (getSpace(open.o.spaceId)?.name ?? 'Payout') : ''}
        footer={
          open && (
            <Button block onClick={() => navigate(`/vendor/orders/${open.o.id}`)}>
              Open the order
            </Button>
          )
        }
      >
        {open && <Breakdown o={open.o} on={open.p.on} paid={open.p.kind === 'paid'} />}
      </Sheet>
    </section>
  )
}

function Breakdown({ o, on, paid }: { o: VendorOrder; on: string | null; paid: boolean }) {
  const yours = orderVendorTotal(o)
  const renter = orderRenterTotal(o)
  return (
    <div className="pb-3">
      <p className="text-[15px] text-slate">
        {occasionLabel(o)} · {dayShort(o.date)}
      </p>
      <div className="-mx-4 mt-2 divide-y divide-line tabular-nums">
        <Fact label="Your price">{formatSAR(yours)}</Fact>
        <Fact label="The renter paid">{formatSAR(renter)}</Fact>
        <Fact label="Masa7a’s 20% (paid by the renter)">{formatSAR(renter - yours)}</Fact>
        <Fact label={paid ? 'Paid to you' : 'Payout date'}>{on ? dayShort(on) : '—'}</Fact>
      </div>
      <p className="mt-3 text-[13px] leading-[18px] text-slate">You get your full price. Masa7a’s fee is added on the renter’s side.</p>
    </div>
  )
}
