import { useNavigate } from 'react-router-dom'
import { Group, OwnerPage } from '../../components/owner/OwnerUi'
import { dayLong, dayShort, todayIso } from '../../components/owner/HostUi'
import LargeTitle from '../../components/shell/LargeTitle'
import { usePageChrome } from '../../components/shell/PageChrome'
import { useBanner } from '../../components/shell/Banner'
import Button from '../../components/ui/Button'
import Emoji from '../../components/ui/Emoji'
import { JobCard, OrderRow, useNow, useVendorOrders } from '../../components/vendor/VendorUi'
import { getSpace } from '../../data/spaces'
import { DEMO_VENDOR_ID, getVendor } from '../../data/vendors'
import { EMPTY_EMOJI, STATUS_EMOJI } from '../../lib/emoji'
import { formatSAR } from '../../lib/pricing'
import { answerHoursLeft, nextStep, occasionLabel, orderVendorTotal, payoutState, vendorSegment, type VendorAction } from '../../lib/vendorOrders'

/** Banner and undo-bar wording after a day-of step (spec §5). */
const DONE: Partial<Record<VendorAction, string>> = {
  'on-my-way': 'You’re on the way',
  'packed-down': 'Packed down',
}

/**
 * Vendor Today (/vendor): today's jobs first, with their one next step; then what needs an answer,
 * this month and what's coming up. The demo vendor is Dana Print House (fictional).
 */
export default function VendorToday() {
  usePageChrome({ title: 'Today' })
  const navigate = useNavigate()
  const banner = useBanner()
  const { mine, act, undo } = useVendorOrders()
  const now = useNow()
  const vendor = getVendor(DEMO_VENDOR_ID)!
  // Worked out on every render, so the event-day card moves if the app stays open past midnight.
  const today = todayIso(now)
  const month = today.slice(0, 7)

  const jobs = mine
    .filter((o) => o.date === today && vendorSegment(o) === 'upcoming')
    .sort((a, b) => a.timeline.vendorArrive.localeCompare(b.timeline.vendorArrive))
  const cards = jobs
  const needs = mine.filter((o) => vendorSegment(o) === 'new').sort((a, b) => answerHoursLeft(a, now) - answerHoursLeft(b, now))
  const coming = mine.filter((o) => vendorSegment(o) === 'upcoming' && o.date > today)
  const monthOrders = mine.filter((o) => o.date.startsWith(month) && o.status !== 'cancelled' && o.status !== 'declined')
  const earned = monthOrders.filter((o) => payoutState(o, today).kind !== 'none').reduce((t, o) => t + orderVendorTotal(o), 0)
  const booked = monthOrders.filter((o) => payoutState(o, today).kind === 'none').reduce((t, o) => t + orderVendorTotal(o), 0)
  const open = (id: string) => navigate(`/vendor/orders/${id}`)
  const next = coming[0]

  const run = (id: string, action: VendorAction) => {
    if (action === 'set-up-done') return open(id) // the photo step lives on the order
    act(id, action, 'vendor')
    const o = mine.find((x) => x.id === id)
    banner.show({
      title: DONE[action] ?? 'Done',
      body: o ? `${occasionLabel(o)} · ${getSpace(o.spaceId)?.name ?? ''}` : undefined,
      icon: 'check',
      action: { label: 'Undo', onPress: () => undo(id) },
    })
  }

  return (
    <section className="pb-8">
      <LargeTitle>Today</LargeTitle>
      <OwnerPage>
        <p className="px-5 text-[17px] text-slate">
          {dayLong(today)} · {vendor.name}
        </p>

        {cards.length > 0 ? (
          <section className="mt-4" aria-labelledby="today-jobs">
            <h2 id="today-jobs" className="label mb-2 px-5">
              {cards.length === 1 ? 'Today’s job' : `Today’s jobs (${cards.length})`}
            </h2>
            <div className="space-y-3">
              {cards.map((o) => {
                const step = nextStep(o, 'vendor', today)
                return (
                  <JobCard key={o.id} order={o} now={now} onOpen={() => open(o.id)}>
                    {step.action && step.enabled ? (
                      <Button variant="primary" block haptic onClick={() => run(o.id, step.action!)}>
                        {step.label}
                      </Button>
                    ) : (
                      <p className="text-center text-[15px] text-slate">{step.note}</p>
                    )}
                  </JobCard>
                )
              })}
            </div>
          </section>
        ) : (
          <p className="card mx-4 mt-4 flex min-h-14 items-center px-4 py-3 text-[15px] text-ink">
            <span>
              <Emoji char={EMPTY_EMOJI.bookings} />
              No jobs today
              {next ? (
                <span className="text-slate">
                  {' '}
                  · next: {dayShort(next.date)}, {getSpace(next.spaceId)?.name ?? 'a space'}
                </span>
              ) : null}
            </span>
          </p>
        )}

        {needs.length > 0 ? (
          <Group title={`Needs your answer (${needs.length})`} footer="Renters see your answer at once. Answer within 24 hours to keep your reply time.">
            {needs.map((o) => (
              <OrderRow key={o.id} order={o} viewer="vendor" today={today} onClick={() => open(o.id)} />
            ))}
          </Group>
        ) : (
          <Group title="Needs your answer">
            <p className="flex min-h-12 items-center px-4 py-2 text-[17px] font-semibold text-ink">
              <Emoji char={STATUS_EMOJI.confirmed} />
              All caught up
            </p>
          </Group>
        )}

        {/* Earnings at a glance (Chat took the Earnings tab, 5 Dec 2026): the full page stays at /vendor/earnings */}
        <button
          type="button"
          onClick={() => navigate('/vendor/earnings')}
          className="card-dark focus-ring pressable mx-4 mt-6 block w-[calc(100%-2rem)] p-4 text-left"
          style={{ background: 'var(--sr-bg-mint-glow)' }}
        >
          <span className="flex items-center justify-between gap-3">
            <span className="label !text-paper/75">Earnings · this month</span>
            <span className="flex items-center gap-1 text-[15px] font-semibold text-paper">
              See all
              <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </span>
          {earned + booked > 0 ? (
            <>
              <span className="block font-display text-[40px] font-bold leading-[48px] tracking-[-0.02em] text-paper tabular-nums">{formatSAR(earned + booked)}</span>
              <span className="block text-[15px] leading-5 text-paper/80 tabular-nums">
                {formatSAR(earned)} earned · {formatSAR(booked)} booked ahead
              </span>
            </>
          ) : (
            <span className="mt-1 block text-[17px] leading-6 text-paper">No orders this month yet.</span>
          )}
        </button>

        {coming.length > 0 && (
          <Group title="Coming up">
            {coming.slice(0, 3).map((o) => (
              <OrderRow key={o.id} order={o} viewer="vendor" today={today} onClick={() => open(o.id)} />
            ))}
          </Group>
        )}

        <p className="mt-6 px-5 text-[13px] leading-[18px] text-slate">
          Orders come only from booked Masa7a spaces, so the date, the place and the host’s access rules are settled before you say yes.
        </p>
      </OwnerPage>
    </section>
  )
}
