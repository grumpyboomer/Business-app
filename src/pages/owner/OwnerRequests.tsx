import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { RequestRow, todayIso } from '../../components/owner/HostUi'
import { OwnerPage } from '../../components/owner/OwnerUi'
import { useHost } from '../../components/owner/useHost'
import LargeTitle from '../../components/shell/LargeTitle'
import { usePageChrome } from '../../components/shell/PageChrome'
import { useReduceMotion } from '../../components/shell/ReduceMotion'
import EmptyState from '../../components/ui/EmptyState'
import SegmentedControl from '../../components/ui/SegmentedControl'
import type { EmptyEmojiKey } from '../../lib/emoji'
import { requestsIn, type RequestBucket } from '../../lib/owner'
import { HOST_SPACE_ID } from '../../data/ownerDemo'
import { OrderRow } from '../../components/vendor/VendorUi'
import { canAct } from '../../lib/vendorOrders'
import { spring } from '../../lib/motion'

/**
 * Requests tab (/owner/requests): Pending, Upcoming and Past for the host's space. Approving a
 * request (on /owner/requests/:id) moves it to Upcoming; declining moves it to Past. Vendors lists
 * the vendor visits booked into the host's space, upcoming first (the ones waiting for his OK on
 * top) and earlier visits under "Earlier"; each opens /owner/requests/vendor/:id.
 */

type Segment = RequestBucket | 'vendors'

const EMPTY: Record<Segment, [EmptyEmojiKey, string, string]> = {
  vendors: ['orders', 'No vendor visits', 'When a renter adds services, the vendor’s visit shows up here for your OK.'],
  pending: ['all-answered', 'All caught up', 'New booking requests show up here. You’ll get a notification for each one.'],
  upcoming: ['bookings', 'No bookings coming up', 'Approved requests show up here with the guest’s plan.'],
  past: ['requests', 'Nothing here yet', 'Finished bookings and the requests you declined show up here.'],
}

/** Remembers the chosen segment for the visit, so Back from a request lands on the same list. */
let lastSegment: Segment = 'pending'

export default function OwnerRequests() {
  usePageChrome({ title: 'Requests' })
  const navigate = useNavigate()
  const location = useLocation()
  const reduced = useReduceMotion()
  const { all, state } = useHost()
  const asked = (location.state as { segment?: Segment } | null)?.segment
  const [segment, setSegmentRaw] = useState<Segment>(asked ?? lastSegment)
  const setSegment = (s: Segment) => {
    lastSegment = s
    setSegmentRaw(s)
  }
  const today = todayIso()
  const lists = { pending: requestsIn(all, 'pending'), upcoming: requestsIn(all, 'upcoming'), past: requestsIn(all, 'past') }
  const visits = state.vendor.orders.filter((o) => o.spaceId === HOST_SPACE_ID && o.status !== 'declined' && o.status !== 'cancelled')
  // Upcoming first (waiting for the owner's OK on top, then soonest); earlier visits newest first.
  const toAnswer = (o: (typeof visits)[number]) => Number(canAct(o, 'approve-access', 'owner'))
  const visitsAhead = visits.filter((o) => o.date >= today).sort((a, b) => toAnswer(b) - toAnswer(a) || a.date.localeCompare(b.date))
  const visitsEarlier = visits.filter((o) => o.date < today).sort((a, b) => b.date.localeCompare(a.date))
  const visitsToAnswer = visits.filter((o) => canAct(o, 'approve-access', 'owner')).length
  const list = segment === 'vendors' ? [] : lists[segment]

  return (
    <section className="pb-8">
      <LargeTitle>Requests</LargeTitle>
      <OwnerPage>
        <div className="px-4 pt-1">
          <SegmentedControl
            label="Show"
            className="flex w-full"
            value={segment}
            onChange={setSegment}
            options={[
              { value: 'pending', label: 'Pending', count: lists.pending.length },
              { value: 'upcoming', label: 'Upcoming' },
              { value: 'past', label: 'Past' },
              { value: 'vendors', label: 'Vendors', count: visitsToAnswer },
            ]}
          />
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={segment}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={spring.snappy}
            className="mt-4 px-4"
          >
            {segment === 'vendors' && visits.length > 0 ? (
              <>
                {(
                  [
                    ['Vendor visits', visitsAhead],
                    ['Earlier', visitsEarlier],
                  ] as const
                ).map(
                  ([title, group]) =>
                    group.length > 0 && (
                      <section key={title} aria-label={title} className="mb-4">
                        <h2 className="label mb-2 px-1">{title}</h2>
                        <ul className="card divide-y divide-line overflow-hidden">
                          {group.map((o) => (
                            <li key={o.id}>
                              <OrderRow order={o} viewer="owner" today={today} onClick={() => navigate(`/owner/requests/vendor/${o.id}`)} />
                            </li>
                          ))}
                        </ul>
                      </section>
                    ),
                )}
                <p className="px-1 text-[13px] leading-[18px] text-slate">Vendors booked by your guests. You approve when they arrive and leave; change the rules in Spaces › Vendors and access.</p>
              </>
            ) : list.length > 0 ? (
              <>
                <ul className="card divide-y divide-line overflow-hidden">
                  <AnimatePresence initial={false}>
                    {list.map((r) => (
                      <motion.li key={r.id} layout={!reduced} exit={{ opacity: 0, height: 0 }} transition={spring.snappy}>
                        <RequestRow r={r} today={today} onClick={() => navigate(`/owner/requests/${r.id}`)} />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
                <p className="mt-2 px-1 text-[13px] leading-[18px] text-slate">
                  {segment === 'pending'
                    ? 'Answer within 24 hours. Guests pay only after you approve.'
                    : segment === 'upcoming'
                      ? 'Guests have signed the agreement and paid. You get the payout two working days after each event.'
                      : 'Amounts are your payout after the Masa7a commission.'}
                </p>
              </>
            ) : (
              <EmptyState emoji={`empty.${EMPTY[segment][0]}`} title={EMPTY[segment][1]} body={EMPTY[segment][2]} card={false} />
            )}
          </motion.div>
        </AnimatePresence>
      </OwnerPage>
    </section>
  )
}
