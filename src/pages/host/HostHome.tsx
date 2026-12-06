import NumberFlow from '@number-flow/react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ActionIcon, DateTile, RequestRow, SectionHead, TextAction, dayShort, firstName, monthName, shortName, timeRange, todayIso, whenLabel } from '../../components/owner/HostUi'
import DemandRadar, { RADAR_FOOTNOTE } from '../../components/owner/DemandRadar'
import EventDayCard from '../../components/owner/EventDayCard'
import IdleHoursCalculator, { idleTeaser } from '../../components/owner/IdleHoursCalculator'
import { OwnerPage } from '../../components/owner/OwnerUi'
import { hasOwnerMemory, listingProgress, loadListDraft, OWNER_KEYS, ownerTrack, useOwnerMemory } from '../../components/owner/ownerStore'
import { useHost } from '../../components/owner/useHost'
import { useBanner } from '../../components/shell/Banner'
import LargeTitle from '../../components/shell/LargeTitle'
import { usePageChrome } from '../../components/shell/PageChrome'
import Sheet from '../../components/shell/Sheet'
import { useReduceMotion } from '../../components/shell/ReduceMotion'
import Button from '../../components/ui/Button'
import Emoji from '../../components/ui/Emoji'
import EmptyState from '../../components/ui/EmptyState'
import { COMMISSION_RATE, EVENT_TYPE_LABEL, SPACE_TYPE_LABEL } from '../../config/business'
import { HOST_MONTH, HOST_SPACE_ID } from '../../data/ownerDemo'
import { effectiveRules } from '../../data/spaceRules'
import { emojiFor } from '../../lib/emoji'
import { DEMO_ACCOUNTS } from '../../lib/journey'
import { spring, stagger } from '../../lib/motion'
import { demandRadar } from '../../lib/demandRadar'
import { eventDayPlan, hostMonths, hostPayouts, hostSpace, nextEvent, requestsIn } from '../../lib/owner'
import { formatSAR } from '../../lib/pricing'

/**
 * Today (/host), the demo host's home: a greeting, requests that need an answer, the next
 * bookings, this month's earnings at a glance and quick actions. Everything comes from
 * data/ownerDemo.ts with the host's answers applied (lib/owner.ts), so it matches the other tabs.
 */

const sar = { style: 'currency', currency: 'SAR', currencyDisplay: 'code', maximumFractionDigits: 0 } as const

function greeting(hour: number) {
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

export default function HostHome() {
  usePageChrome({ title: 'Today' })
  const navigate = useNavigate()
  const reduced = useReduceMotion()
  const { state, all } = useHost()
  const banner = useBanner()
  const now = new Date()
  const [idleOpen, setIdleOpen] = useState(false)
  const [radarOpen, setRadarOpen] = useState(false)
  const radarSpace = hostSpace()
  const radar = demandRadar(radarSpace)
  const teaser = idleTeaser()
  const today = todayIso(now)
  const name = firstName((state.account ?? DEMO_ACCOUNTS.owner).name)

  const pending = requestsIn(all, 'pending')
  const upcoming = requestsIn(all, 'upcoming').filter((r) => r.date >= today)
  // The next event has its own card above, so Coming up starts after it.
  const nextUp = (upcoming.length ? upcoming : requestsIn(all, 'upcoming')).filter((r) => r.id !== nextEvent(all, today)?.id).slice(0, 3)
  const months = hostMonths(all).slice(-6)
  const month = months.find((m) => m.month === HOST_MONTH) ?? months[months.length - 1]
  const top = Math.max(...months.map((m) => m.earned + m.booked), 1)
  const nextPayout = hostPayouts(all).find((p) => p.status === 'scheduled')

  // Next event (WP-4): the next confirmed booking within 7 days, with who arrives when.
  const next = nextEvent(all, today)
  const plan = next ? eventDayPlan(next, state.vendor.orders) : null
  const entrance = effectiveRules(HOST_SPACE_ID, state.vendor.ruleEdits[HOST_SPACE_ID]).access.entranceNotes
  const [sent, setSent] = useOwnerMemory<Record<string, boolean>>(OWNER_KEYS.accessSent, {})
  const nextId = next?.id
  useEffect(() => {
    if (nextId) ownerTrack('owner_next_event_viewed', { bookingId: nextId })
  }, [nextId])
  const sendAccess = () => {
    if (!next || !plan || sent[next.id]) return
    const n = plan.vendors.length
    setSent((prev) => ({ ...prev, [next.id]: true }))
    banner.show({ title: 'Access details sent', body: `In your chats with ${shortName(next.guest.name)}${n ? ` and ${n} vendor${n === 1 ? '' : 's'}` : ''}`, icon: 'check', to: '/owner/chat' })
    ownerTrack('owner_access_details_sent', { bookingId: next.id, recipients: 1 + n })
  }

  // A space still being listed: the step comes from what is saved (list → price → hours → verify).
  const [listDraft] = useState(() => loadListDraft())
  const progress = listingProgress({ draft: listDraft, listing: state.listing, live: state.ownerLive, hoursSaved: hasOwnerMemory(OWNER_KEYS.hours) })
  const draftStep = progress?.step ?? 0
  const draftName = listDraft
    ? listDraft.name || (listDraft.type ? `your ${SPACE_TYPE_LABEL[listDraft.type].toLowerCase()}` : 'your new space')
    : state.listing
      ? state.listing.name || `your ${SPACE_TYPE_LABEL[state.listing.type].toLowerCase()}`
      : ''

  const actions = [
    { label: 'Edit price', icon: 'price', to: `/owner/spaces/${HOST_SPACE_ID}/price` },
    { label: 'Block dates', icon: 'calendar', to: `/owner/spaces/${HOST_SPACE_ID}/availability` },
    { label: 'View listing', icon: 'eye', to: `/space/${HOST_SPACE_ID}` },
    { label: 'Add a space', icon: 'plus', to: '/owner/list' },
  ] as const

  return (
    <section className="pb-8">
      <p className="label px-5 pt-2">{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <LargeTitle>
        {greeting(now.getHours())}, {name}
      </LargeTitle>
      <OwnerPage>
        {/* Requests that need an answer */}
        <section className="mt-3 px-4" aria-labelledby="needs-answer">
          <span id="needs-answer" className="sr-only">
            Needs your answer, {pending.length}
          </span>
          <SectionHead title="Needs your answer" count={pending.length} action={pending.length > 0 && <TextAction onClick={() => navigate('/owner/requests')}>See all</TextAction>} />
          {pending.length > 0 ? (
            <ul className="card divide-y divide-line overflow-hidden">
              {pending.slice(0, 3).map((r, k) => (
                <motion.li key={r.id} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring.snappy, delay: k * stagger }}>
                  <RequestRow r={r} today={today} onClick={() => navigate(`/owner/requests/${r.id}`)} />
                </motion.li>
              ))}
            </ul>
          ) : (
            <EmptyState emoji="empty.all-answered" title="All caught up" body="New requests show up here." className="!py-6" />
          )}
          {pending.length > 0 && <p className="mt-2 px-1 text-[13px] leading-[18px] text-slate">Answer within 24 hours. Guests pay only after you approve.</p>}
        </section>

        {/* Next event: who arrives when */}
        {next && plan && (
          <section className="mt-7 px-4" aria-label="Next event">
            <SectionHead title="Next event" />
            <EventDayCard r={next} steps={plan.steps} entrance={entrance} vendors={plan.vendors} sent={Boolean(sent[next.id])} onOpen={() => navigate(`/owner/requests/${next.id}`)} onSend={sendAccess} />
          </section>
        )}

        {/* Next bookings */}
        <section className="mt-7 px-4" aria-label="Coming up">
          <SectionHead title="Coming up" action={<TextAction onClick={() => navigate('/owner/requests', { state: { segment: 'upcoming' } })}>See all</TextAction>} />
          <ul className="card divide-y divide-line overflow-hidden">
            {nextUp.map((r, k) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/owner/requests/${r.id}`)}
                  className="focus-ring flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-ink/5"
                >
                  <DateTile date={r.date} accent={k === 0} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px] font-semibold leading-6 text-ink">
                      <Emoji char={emojiFor('event', r.event)} />
                      {EVENT_TYPE_LABEL[r.event]}
                    </span>
                    <span className="block truncate text-[15px] leading-5 text-slate tabular-nums">
                      {whenLabel(r.date, today)} · {timeRange(r)}
                    </span>
                    <span className="block truncate text-[15px] leading-5 text-slate">
                      {shortName(r.guest.name)} · {r.guests} guests
                    </span>
                  </span>
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0 text-slate">
                    <path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Earnings at a glance (Chat took the Earnings tab, 5 Dec 2026): the full page stays at /owner/earnings */}
        <section className="mt-7 px-4" aria-label={`Earnings in ${monthName(month.month)}`}>
          <SectionHead title="Earnings" action={<TextAction onClick={() => navigate('/owner/earnings')}>See all</TextAction>} />
          <button type="button" onClick={() => navigate('/owner/earnings')} className="card focus-ring pressable block w-full p-4 text-left">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="label">Earned in {monthName(month.month)}</p>
                <p className="font-display text-[34px] font-bold leading-[42px] tracking-[-0.02em] text-ink tabular-nums">
                  <NumberFlow value={month.earned} format={sar} locales="en-US" animated={!reduced} />
                </p>
                <p className="text-[15px] leading-5 text-slate tabular-nums">+ {formatSAR(month.booked)} booked ahead</p>
              </div>
              <div className="flex h-16 w-28 shrink-0 items-end gap-1.5" aria-hidden="true">
                {months.map((m, k) => (
                  <motion.span
                    key={m.month}
                    className="flex h-full flex-1 origin-bottom flex-col justify-end"
                    initial={reduced ? false : { scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ ...spring.smooth, delay: k * stagger }}
                  >
                    {m.booked > 0 && <span className="block rounded-t-[3px] bg-accent/35" style={{ height: `${(m.booked / top) * 100}%` }} />}
                    <span
                      className={`block ${m.booked > 0 ? '' : 'rounded-t-[3px]'} ${m.month === month.month ? 'bg-accent' : 'bg-ink/20'}`}
                      style={{ height: `${Math.max(4, (m.earned / top) * 100)}%` }}
                    />
                  </motion.span>
                ))}
              </div>
            </div>
            {nextPayout && (
              <p className="mt-3 border-t border-line pt-3 text-[15px] leading-5 text-ink">
                Next payout <span className="font-semibold tabular-nums">{formatSAR(nextPayout.amount)}</span> on {dayShort(nextPayout.date)}
              </p>
            )}
          </button>
        </section>

        {/* Demand Radar (Pello comparison port 2, 6 Dec): what renters nearby look for, and when */}
        <section className="mt-7 px-4" aria-label="Demand near you">
          <SectionHead title="Demand near you" action={<TextAction onClick={() => setRadarOpen(true)}>See all</TextAction>} />
          <DemandRadar views={radar.slice(0, 3)} />
          <p className="mt-2 px-1 text-[13px] leading-[18px] text-slate">For {radarSpace.name} · {radarSpace.district}. Public events need a GEA permit; the Masa7a team confirms permits.</p>
        </section>

        {/* Idle Hours calculator (Pello comparison port 1, 6 Dec): what more idle space could earn */}
        <section className="mt-7 px-4" aria-labelledby="idle-hours-title">
          <SectionHead title="Idle hours" />
          <div className="card p-4">
            <p id="idle-hours-title" className="label">Got more idle space?</p>
            <p className="font-display text-[28px] font-bold leading-9 tracking-[-0.01em] text-ink tabular-nums">
              {formatSAR(teaser.net)} <span className="font-body text-[17px] font-semibold text-slate">a month</span>
            </p>
            <p className="text-[15px] leading-5 text-slate">
              A {teaser.label.toLowerCase()}’s {teaser.hours} quiet hours a week, a quarter of them booked, after the {Math.round(COMMISSION_RATE * 100)}% commission.
            </p>
            <Button variant="secondary" block className="mt-4" onClick={() => setIdleOpen(true)}>
              Work out yours
            </Button>
          </div>
        </section>

        {/* A space still being listed */}
        {progress && (
          <section className="mt-7 px-4" aria-label="Finish your listing">
            <div className="card p-4">
              <p className="label">
                Step {draftStep} of 4{progress.question ? ` · question ${progress.question} of 6` : ''}
              </p>
              <p className="mt-1 truncate text-[17px] font-semibold leading-6 text-ink">Finish listing {draftName}</p>
              <div className="mt-3 flex gap-1.5" aria-hidden="true">
                {[1, 2, 3, 4].map((n) => (
                  <span key={n} className={`h-1 flex-1 rounded-full ${n < draftStep ? 'bg-accent' : 'bg-line'}`} />
                ))}
              </div>
              <Button variant="secondary" block className="mt-4" onClick={() => navigate(progress.to)}>
                Continue
              </Button>
            </div>
          </section>
        )}

        {/* Quick actions */}
        <section className="mt-7 px-4" aria-label="Quick actions">
          <SectionHead title="Quick actions" />
          <div className="grid grid-cols-2 gap-3">
            {actions.map((a) => (
              <button key={a.label} type="button" onClick={() => navigate(a.to)} className="card focus-ring pressable flex min-h-[84px] flex-col justify-between gap-2 p-3.5 text-left">
                <span className="grid size-9 place-items-center rounded-full bg-mint-tint text-ink">
                  <ActionIcon name={a.icon} />
                </span>
                <span className="text-[17px] font-semibold leading-6 text-ink">{a.label}</span>
              </button>
            ))}
          </div>
        </section>
      </OwnerPage>
      <Sheet open={radarOpen} onClose={() => setRadarOpen(false)} title="Demand near you">
        <p className="mb-3 text-[15px] leading-5 text-slate">
          What renters near {radarSpace.name} look for, busiest first. Open those hours to catch them.
        </p>
        <DemandRadar views={radar} />
        <p className="mt-3 text-[13px] leading-[18px] text-slate">{RADAR_FOOTNOTE}</p>
        <Button
          variant="primary"
          block
          className="mt-4"
          onClick={() => {
            setRadarOpen(false)
            navigate(`/owner/spaces/${HOST_SPACE_ID}/availability`)
          }}
        >
          Adjust your hours
        </Button>
      </Sheet>
      <Sheet open={idleOpen} onClose={() => setIdleOpen(false)} title="What could idle hours earn?">
        <IdleHoursCalculator
          onListSpace={() => {
            setIdleOpen(false)
            navigate('/owner/list')
          }}
        />
      </Sheet>
    </section>
  )
}
