import NumberFlow from '@number-flow/react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { dayShort, lengthLabel, monthName, monthShort, shortName, useNotOpen } from '../../components/owner/HostUi'
import { Group, OwnerPage, Row } from '../../components/owner/OwnerUi'
import { useHost } from '../../components/owner/useHost'
import LargeTitle from '../../components/shell/LargeTitle'
import { usePageChrome } from '../../components/shell/PageChrome'
import { useReduceMotion } from '../../components/shell/ReduceMotion'
import Sheet from '../../components/shell/Sheet'
import { COMMISSION_RATE, EVENT_TYPE_LABEL, RENTER_SERVICE_FEE_RATE } from '../../config/business'
import { HOST_BANK_LAST4, HOST_MONTH, HOST_SPACE_ID } from '../../data/ownerDemo'
import { spring, stagger } from '../../lib/motion'
import { hostMonths, hostPayouts, monthPayoutRows, payoutTotals, type HostPayoutView } from '../../lib/owner'
import { formatSAR } from '../../lib/pricing'

/**
 * Earnings tab (/owner/earnings): the balance on its way, the next payout, a month chart (earned
 * and booked ahead) and the payout history, each payout opening its breakdown. All amounts come
 * from lib/owner.ts at the space's rates minus the commission, so they match Today and Requests.
 */

const pct = (r: number) => `${Math.round(r * 100)}%`
/** A table cell amount: the SAR sits in the column heading, so cells show only the number. */
const amount = (n: number) => formatSAR(n).replace('SAR ', '')
const sar = { style: 'currency', currency: 'SAR', currencyDisplay: 'code', maximumFractionDigits: 0 } as const

export default function Earnings() {
  usePageChrome({ title: 'Earnings' })
  const navigate = useNavigate()
  const reduced = useReduceMotion()
  const { all } = useHost()
  const { notice, show } = useNotOpen()
  const months = hostMonths(all).slice(-6)
  const [picked, setPicked] = useState(HOST_MONTH)
  const [open, setOpen] = useState<HostPayoutView | null>(null)
  // The chart's table alternative (WP-10, W3C complex images): same numbers, as rows.
  const [asTable, setAsTable] = useState(false)
  const shown = months.find((m) => m.month === picked) ?? months[months.length - 1]
  const top = Math.max(...months.map((m) => m.earned + m.booked), 1)
  const payouts = hostPayouts(all)
  const scheduled = payouts.filter((p) => p.status === 'scheduled')
  const balance = scheduled.reduce((t, p) => t + p.amount, 0)
  const next = scheduled[scheduled.length - 1]
  const total = (m: (typeof months)[number]) => m.earned + m.booked
  const rows = monthPayoutRows(all, shown.month)
  const sums = payoutTotals(rows)

  return (
    <>
      <section className="pb-8">
        <LargeTitle>Earnings</LargeTitle>
        <OwnerPage>
          {/* Balance and next payout */}
          <section className="card-dark mx-4 mt-2 p-4" style={{ background: 'var(--sr-bg-mint-glow)' }} aria-label="Balance">
            <p className="label !text-paper/75">On its way to you</p>
            <p className="font-display text-[40px] font-bold leading-[48px] tracking-[-0.02em] text-paper tabular-nums">
              <NumberFlow value={balance} format={sar} locales="en-US" animated={!reduced} />
            </p>
            <p className="text-[15px] leading-5 text-paper/80">
              {next ? `Next payout ${dayShort(next.date)} · ` : ''}bank account ••{HOST_BANK_LAST4}
            </p>
          </section>

          {/* Month chart */}
          <section className="card mx-4 mt-4 p-4" aria-label="Earnings by month">
            <p className="label">{shown.month === HOST_MONTH ? `${monthName(shown.month, true)} · earned and booked` : monthName(shown.month, true)}</p>
            <p className="sr-only" aria-live="polite">
              {monthName(shown.month, true)}: {formatSAR(total(shown))}
            </p>
            <p className="font-display text-[34px] font-bold leading-[42px] tracking-[-0.02em] text-ink tabular-nums" aria-hidden="true">
              <NumberFlow value={total(shown)} format={sar} locales="en-US" animated={!reduced} />
            </p>
            <p className="text-[15px] leading-5 text-slate tabular-nums">
              {shown.bookings} booking{shown.bookings === 1 ? '' : 's'}
              {shown.booked > 0 ? ` · ${formatSAR(shown.earned)} earned, ${formatSAR(shown.booked)} booked ahead` : ' · after commission'}
            </p>

            {asTable ? (
              <table className="mt-4 w-full text-left text-[15px] tabular-nums">
                <caption className="sr-only">Earnings by month, after the commission</caption>
                <thead>
                  <tr className="border-b border-line text-[13px] text-slate">
                    <th scope="col" className="py-2 font-semibold">Month</th>
                    <th scope="col" className="py-2 text-right font-semibold">Earned</th>
                    <th scope="col" className="py-2 text-right font-semibold">Booked ahead</th>
                    <th scope="col" className="py-2 text-right font-semibold">Bookings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {months.map((m) => (
                    <tr key={m.month} className={m.month === shown.month ? 'font-semibold text-ink' : 'text-ink'}>
                      <th scope="row" className="py-2 font-semibold">
                        <button type="button" className="focus-ring min-h-11 rounded-[6px] text-left" aria-pressed={m.month === shown.month} onClick={() => setPicked(m.month)}>
                          {monthShort(m.month)}
                        </button>
                      </th>
                      <td className="py-2 text-right">{formatSAR(m.earned)}</td>
                      <td className="py-2 text-right">{m.booked > 0 ? formatSAR(m.booked) : '—'}</td>
                      <td className="py-2 text-right">{m.bookings}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
            <div className="mt-5 flex h-40 items-end gap-2" role="group" aria-label="Pick a month">
              {months.map((m, k) => {
                const on = m.month === shown.month
                return (
                  <button
                    key={m.month}
                    type="button"
                    aria-pressed={on}
                    aria-label={`${monthName(m.month, true)}: ${formatSAR(total(m))}`}
                    onClick={() => setPicked(m.month)}
                    className="focus-ring flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5 rounded-[8px]"
                  >
                    <motion.span
                      className="flex w-full flex-1 origin-bottom flex-col justify-end"
                      initial={reduced ? false : { scaleY: 0, opacity: 0 }}
                      animate={{ scaleY: 1, opacity: 1 }}
                      transition={{ ...spring.smooth, delay: reduced ? 0 : k * stagger * 2 }}
                    >
                      {m.booked > 0 && (
                        <span
                          className={`block w-full rounded-t-[8px] border-2 border-b-0 border-dashed ${on ? 'border-accent bg-accent/20' : 'border-ink/25 bg-transparent'}`}
                          style={{ height: `${(m.booked / top) * 100}%` }}
                        />
                      )}
                      <span
                        className={`block w-full ${m.booked > 0 ? '' : 'rounded-t-[8px]'} rounded-b-[3px] ${on ? 'bg-accent' : 'bg-ink/15'}`}
                        style={{ height: `${Math.max(3, (m.earned / top) * 100)}%` }}
                      />
                    </motion.span>
                    <span className={`text-[13px] font-semibold ${on ? 'text-ink' : 'text-slate'}`}>{monthShort(m.month)}</span>
                  </button>
                )
              })}
            </div>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-slate">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-3 rounded-[3px] bg-accent" aria-hidden="true" />
                Earned
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-3 rounded-[3px] border-2 border-dashed border-accent" aria-hidden="true" />
                Booked ahead
              </span>
              <span>Tap a month</span>
              <button type="button" aria-pressed={asTable} onClick={() => setAsTable((v) => !v)} className="focus-ring -my-2 ms-auto min-h-11 rounded-full px-1 text-[15px] font-semibold text-accent">
                {asTable ? 'View as chart' : 'View as table'}
              </button>
            </div>
          </section>

          {/* Per booking: value, Masa7a's fee, payout (Pello comparison port 4, 6 Dec). No VAT line. */}
          <section className="mx-4 mt-6" aria-labelledby="per-booking-title">
            <h2 id="per-booking-title" className="label mb-2 px-1">
              Per booking · {monthName(shown.month)}
            </h2>
            <div className="card overflow-hidden">
              <table className="w-full table-fixed text-left text-[15px] leading-5 tabular-nums">
                <caption className="sr-only">
                  Bookings in {monthName(shown.month, true)}: booking value, Masa7a’s {pct(COMMISSION_RATE)} fee and your payout, in SAR
                </caption>
                <colgroup>
                  <col />
                  <col className="w-[72px]" />
                  <col className="w-[60px]" />
                  <col className="w-[76px]" />
                </colgroup>
                <thead>
                  <tr className="border-b border-line text-[13px] leading-[18px] text-slate">
                    <th scope="col" className="py-2 ps-4 font-semibold">Booking</th>
                    <th scope="col" className="py-2 text-right font-semibold">Value</th>
                    <th scope="col" className="py-2 text-right font-semibold">Fee {pct(COMMISSION_RATE)}</th>
                    <th scope="col" className="py-2 pe-4 text-right font-semibold">You get</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((row) => {
                    const r = row.request
                    const when = row.date ? dayShort(row.date) : `${monthShort(shown.month)} booking`
                    const what = r ? EVENT_TYPE_LABEL[r.event] : null
                    return (
                      <tr key={row.key} className="align-top text-ink">
                        <th scope="row" className="py-2.5 ps-4 font-normal">
                          {r ? (
                            <button type="button" onClick={() => navigate(`/owner/requests/${r.id}`)} className="focus-ring -my-1 block min-h-11 w-full rounded-[6px] py-1 text-left">
                              <span className="block font-semibold">{when}</span>
                              {what && <span className="block text-[13px] leading-[18px] text-slate">{what}</span>}
                            </button>
                          ) : (
                            <>
                              <span className="block font-semibold">{when}</span>
                              {what && <span className="block text-[13px] leading-[18px] text-slate">{what}</span>}
                            </>
                          )}
                          <span className="block text-[13px] leading-[18px] text-slate">
                            {lengthLabel(row)}
                            {row.status === 'booked' && <span className="font-semibold text-accent"> · to come</span>}
                          </span>
                        </th>
                        <td className="py-2.5 text-right">{amount(row.gross)}</td>
                        <td className="py-2.5 text-right text-slate">−{amount(row.commission)}</td>
                        <td className="py-2.5 pe-4 text-right font-semibold">{amount(row.payout)}</td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line bg-cloud/60 font-semibold text-ink">
                    <th scope="row" className="py-3 ps-4 font-semibold">
                      Total
                      <span className="block text-[13px] font-normal leading-[18px] text-slate">
                        {rows.length} booking{rows.length === 1 ? '' : 's'}
                      </span>
                    </th>
                    <td className="py-3 text-right">{amount(sums.gross)}</td>
                    <td className="py-3 text-right text-slate">−{amount(sums.commission)}</td>
                    <td className="py-3 pe-4 text-right text-accent">{amount(sums.payout)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="mt-2 px-1 text-[13px] leading-[18px] text-slate">
              Amounts in SAR. Masa7a keeps {pct(COMMISSION_RATE)} of the space price; the rest is yours. Tap a month above to see its bookings.
            </p>
          </section>

          {/* Payout history */}
          <Group title="Payouts" footer={`Paid by our SAMA-licensed payment partner two working days after each event.`}>
            {payouts.map((p) => {
              const r = p.requests[0]
              return (
                <Row
                  key={p.date}
                  title={dayShort(p.date)}
                  subtitle={r ? `${shortName(r.guest.name)} · ${EVENT_TYPE_LABEL[r.event]}` : 'Payout'}
                  trailing={
                    <span className="block text-right">
                      <span className="block font-semibold text-ink tabular-nums">{formatSAR(p.amount)}</span>
                      <span className={`block text-[13px] ${p.status === 'scheduled' ? 'font-semibold text-accent' : ''}`}>{p.status === 'scheduled' ? 'On its way' : 'Paid'}</span>
                    </span>
                  }
                  onClick={() => setOpen(p)}
                />
              )
            })}
          </Group>

          <Group title="Payout account">
            <Row title={`Bank account ••${HOST_BANK_LAST4}`} subtitle="Verified · in your name" trailing="Change" onClick={() => show('Payout account', 'Changing the bank account isn’t open in the preview yet.')} />
          </Group>

          <Group title="What you pay">
            <Row title={`Commission ${pct(COMMISSION_RATE)}`} subtitle="Of each booking’s space price. No booking, no charge." />
            <Row title={`Guest service fee ${pct(RENTER_SERVICE_FEE_RATE)}`} subtitle="Paid by the guest on top, never from your payout" />
            <Row title="Listing, checks and photos" subtitle="Free" />
          </Group>
          <p className="mt-3 px-5 text-[13px] leading-[18px] text-slate">New income from idle space, with no long lease.</p>
          <div className="mt-2 px-4">
            <button type="button" onClick={() => navigate(`/owner/spaces/${HOST_SPACE_ID}/price`)} className="focus-ring min-h-11 px-1 text-[17px] font-semibold text-accent">
              Change your price
            </button>
          </div>
        </OwnerPage>
      </section>

      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open ? `Payout · ${dayShort(open.date)}` : 'Payout'}>
        {open &&
          open.requests.map((r) => (
            <div key={r.id} className="pb-2">
              <p className="text-[17px] leading-6 text-ink">
                {EVENT_TYPE_LABEL[r.event]} · {shortName(r.guest.name)}
              </p>
              <p className="text-[15px] leading-5 text-slate tabular-nums">
                {dayShort(r.date)} · {lengthLabel(r)} · booking {r.reference}
              </p>
              <ul className="mt-3 divide-y divide-line">
                <li className="flex justify-between gap-4 py-3">
                  <span className="text-slate">Booking value</span>
                  <span className="tabular-nums text-ink">{formatSAR(r.gross)}</span>
                </li>
                <li className="flex justify-between gap-4 py-3">
                  <span className="text-slate">Masa7a commission {pct(COMMISSION_RATE)}</span>
                  <span className="tabular-nums text-ink">− {formatSAR(r.commission)}</span>
                </li>
                <li className="flex justify-between gap-4 py-3 font-semibold">
                  <span className="text-ink">{open.status === 'paid' ? 'Paid to you' : 'On its way to you'}</span>
                  <span className="tabular-nums text-accent">{formatSAR(r.payout)}</span>
                </li>
              </ul>
              <p className="mt-1 text-[13px] leading-[18px] text-slate">To bank account ••{HOST_BANK_LAST4}. Masa7a invoices only its commission.</p>
            </div>
          ))}
      </Sheet>
      {notice}
    </>
  )
}
