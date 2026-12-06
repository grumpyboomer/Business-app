import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Group, OwnerPage } from '../../components/owner/OwnerUi'
import { todayIso, whenLabel } from '../../components/owner/HostUi'
import LargeTitle from '../../components/shell/LargeTitle'
import { usePageChrome } from '../../components/shell/PageChrome'
import Emoji from '../../components/ui/Emoji'
import EmptyState, { type EmptyStateProps } from '../../components/ui/EmptyState'
import SegmentedControl from '../../components/ui/SegmentedControl'
import { OrderRow, useNow, useVendorOrders } from '../../components/vendor/VendorUi'
import { STATUS_EMOJI } from '../../lib/emoji'
import { answerHoursLeft, vendorSegment, type VendorOrder } from '../../lib/vendorOrders'

type Segment = 'new' | 'upcoming' | 'past'

const EMPTY: Record<Segment, { title: string; body: string; emoji?: EmptyStateProps['emoji'] }> = {
  new: { title: 'Nothing new', body: 'New orders from Masa7a bookings land here.', emoji: 'empty.orders' },
  upcoming: { title: 'No jobs coming up', body: 'Accepted orders show here until the event is done.', emoji: 'empty.bookings' },
  past: { title: 'No past orders yet', body: 'Finished and declined orders are kept here.', emoji: 'empty.past' },
}

/** "⏳ Answer within 21 h", or "Overdue" once the 24 hours are up (never a negative number). */
function Deadline({ order, now }: { order: VendorOrder; now: Date }) {
  const h = answerHoursLeft(order, now)
  return h > 0 ? (
    <span className="text-[13px] font-semibold tabular-nums text-slate">
      <Emoji char={STATUS_EMOJI.requested} />
      Answer within {h} h
    </span>
  ) : (
    <span className="text-[13px] font-semibold text-danger">Overdue</span>
  )
}

/** Vendor Orders (/vendor/orders): New (by deadline), Upcoming (by day) and Past (newest first). */
export default function VendorOrders() {
  usePageChrome({ title: 'Orders' })
  const navigate = useNavigate()
  const { mine } = useVendorOrders()
  const now = useNow()
  const today = todayIso(now)
  const counts = { new: 0, upcoming: 0, past: 0 }
  for (const o of mine) counts[vendorSegment(o)]++
  const [seg, setSeg] = useState<Segment>(counts.new ? 'new' : 'upcoming')
  const open = (id: string) => navigate(`/vendor/orders/${id}`)

  const list = mine.filter((o) => vendorSegment(o) === seg)
  if (seg === 'new') list.sort((a, b) => answerHoursLeft(a, now) - answerHoursLeft(b, now))
  if (seg === 'past') list.reverse()

  // Upcoming: one group per day, in date order ("Today", "Tomorrow", then "Tue 8 Dec").
  const days = [...new Set(list.map((o) => o.date))].sort()

  return (
    <section className="pb-8">
      <LargeTitle>Orders</LargeTitle>
      <OwnerPage>
        <div className="px-4">
          <SegmentedControl
            label="Orders"
            className="w-full"
            value={seg}
            onChange={setSeg}
            options={[
              { value: 'new', label: counts.new ? `New (${counts.new})` : 'New' },
              { value: 'upcoming', label: 'Upcoming' },
              { value: 'past', label: 'Past' },
            ]}
          />
        </div>
        {!list.length ? (
          <Group className="!mt-4">
            <EmptyState card={false} emoji={EMPTY[seg].emoji} title={EMPTY[seg].title} body={EMPTY[seg].body} />
          </Group>
        ) : seg === 'upcoming' ? (
          days.map((d, i) => (
            <Group key={d} title={whenLabel(d, today)} className={i === 0 ? '!mt-4' : '!mt-5'}>
              {list
                .filter((o) => o.date === d)
                .map((o) => (
                  <OrderRow key={o.id} order={o} viewer="vendor" today={today} onClick={() => open(o.id)} />
                ))}
            </Group>
          ))
        ) : (
          <Group className="!mt-4" footer={seg === 'new' ? 'Answer within 24 hours to keep your reply time.' : undefined}>
            {list.map((o) => (
              <OrderRow key={o.id} order={o} viewer="vendor" today={today} onClick={() => open(o.id)} meta={seg === 'new' ? <Deadline order={o} now={now} /> : undefined} />
            ))}
          </Group>
        )}
      </OwnerPage>
    </section>
  )
}
