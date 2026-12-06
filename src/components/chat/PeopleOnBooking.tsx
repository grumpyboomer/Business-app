import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import Avatar from '../Avatar'
import { useBanner } from '../shell/Banner'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import Emoji from '../ui/Emoji'
import Icon from '../ui/Icon'
import { firstName, ownerOfSpace } from '../../data/owners'
import { getVendor, vendorName } from '../../data/vendors'
import { bookingThreadId, hostThreadId, unreadCount } from '../../lib/chat/rules'
import { ACCESS_EMOJI, ROLE_EMOJI, VENDOR_EMOJI } from '../../lib/emoji'
import type { ConfirmedBooking } from '../../lib/journey'
import { statusPill } from '../../lib/vendorOrders'
import { useJourney } from '../../state/JourneyContext'
import { VENDOR_TYPE_LABEL } from './AskSheet'
import { useInbox } from './inboxStore'

/**
 * "People on this booking" on the pass (CH-F, PM-HANDOFF §2.3, mock 09):
 * - the host: a masked call and a message button;
 * - each vendor on the booking: category emoji and name, live status, a message button;
 * - a dot on a message button when that thread has unread messages;
 * - the line on masked calls and how long chats stay open.
 * Message buttons open the booking's 1-to-1 threads (/chat/:threadId). The threads exist because
 * Pass calls syncBookings() when it loads. Group chat is not offered (one-to-one only, 5 Dec).
 */
export default function PeopleOnBooking({ booking }: { booking: ConfirmedBooking }) {
  const navigate = useNavigate()
  const banner = useBanner()
  const { state } = useJourney()
  const inbox = useInbox()
  const [calling, setCalling] = useState(false)
  const owner = ownerOfSpace(booking.spaceId)
  const orders = state.vendor.orders.filter((o) => o.bookingRef === booking.reference)
  if (!owner && orders.length === 0) return null

  const unread = (threadId: string | null) => {
    const t = threadId ? inbox.threads.find((x) => x.id === threadId) : undefined
    return t ? unreadCount(t, inbox.messages, 'renter') : 0
  }
  const open = (threadId: string | null) => navigate(threadId ? `/chat/${threadId}` : '/chat')
  const hostId = hostThreadId(booking)

  return (
    <section className="mx-auto mt-6 max-w-[343px] px-4 min-[400px]:px-0" aria-labelledby="people-on-booking">
      <h2 id="people-on-booking" className="label">People on this booking</h2>
      <ul className="mt-2 divide-y divide-line rounded-card border border-line bg-white">
        {owner && (
          <li className="flex items-center gap-3 p-3">
            <Avatar seed={owner.id} gender={owner.gender} name={owner.name} size={44} />
            <div className="min-w-0 flex-1">
              <p className="text-[17px] font-semibold leading-6 text-ink">{owner.name}</p>
              <p className="text-[14px] leading-5 text-slate">
                <Emoji char={ROLE_EMOJI.owner} />
                Host · {owner.responds.replace(/^Usually /, '')}
              </p>
            </div>
            <RoundButton label={`Call ${firstName(owner)}`} onClick={() => setCalling(true)}>
              <Icon name="phone" size={22} />
            </RoundButton>
            <MessageButton name={firstName(owner)} unread={unread(hostId)} onClick={() => open(hostId)} />
          </li>
        )}
        {orders.map((o) => {
          const vendor = getVendor(o.vendorId)
          const type = vendor?.types[0]
          const pill = statusPill(o, 'renter')
          const threadId = bookingThreadId(booking.reference, o.vendorId)
          const name = vendorName(o.vendorId)
          return (
            <li key={o.id} className="flex items-center gap-3 p-3">
              <Avatar seed={o.vendorId} gender="male" name={name} size={44} kind="initials" />
              <div className="min-w-0 flex-1">
                <p className="text-[17px] font-semibold leading-6 text-ink">{name}</p>
                <p className="text-[14px] leading-5 text-slate">
                  <Emoji char={type ? VENDOR_EMOJI[type] : undefined} />
                  {type ? VENDOR_TYPE_LABEL[type] : 'Vendor'}
                </p>
                <p className="text-[14px] font-semibold leading-5 text-ink">
                  <Emoji char={pill.emoji} />
                  {pill.label}
                </p>
              </div>
              <MessageButton name={name} unread={unread(threadId)} onClick={() => open(threadId)} />
            </li>
          )
        })}
      </ul>
      <p className="mt-2 px-1 text-[14px] leading-5 text-slate">
        Calls go through Masa7a, so nobody sees your number. Chats stay open until 7 days after the event.
      </p>

      {owner && (
        <Sheet
          open={calling}
          onClose={() => setCalling(false)}
          title={`Call ${firstName(owner)}`}
          footer={
            <Button
              variant="primary"
              block
              onClick={() => {
                setCalling(false)
                banner.show({ title: 'Calls open in the full app', body: `Masa7a connects you to ${firstName(owner)} on ${maskedNumber(owner.name)}`, icon: 'bell' })
              }}
            >
              Call through Masa7a
            </Button>
          }
        >
          <div className="pb-2">
            <div className="flex items-center gap-3 rounded-card border border-line bg-white p-3">
              <Avatar seed={owner.id} gender={owner.gender} name={owner.name} size={44} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink">
                  <Emoji char={ACCESS_EMOJI.call} />
                  {owner.name}
                </p>
                <p className="text-[15px] tabular-nums text-slate">{maskedNumber(owner.name)}</p>
              </div>
            </div>
            <p className="mt-3 text-[15px] leading-5 text-slate">
              Masa7a connects the call, so neither of you sees the other’s real number. The masked number works until 7 days after the event.
            </p>
          </div>
        </Sheet>
      )}
    </section>
  )
}

/**
 * A made-up, masked phone number that stays the same for one person. Same rule as maskedNumber()
 * in pages/vendor/VendorOrderDetail.tsx (not exported there; see the CH-F report's requests).
 */
function maskedNumber(seed: string): string {
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 100
  return `+966 5• ••• ••${String(h).padStart(2, '0')}`
}

function RoundButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="focus-ring pressable relative grid size-11 shrink-0 place-items-center rounded-full bg-mint-tint text-accent"
    >
      {children}
    </button>
  )
}

function MessageButton({ name, unread, onClick }: { name: string; unread: number; onClick: () => void }) {
  return (
    <RoundButton label={`Message ${name}${unread ? `, ${unread} unread` : ''}`} onClick={onClick}>
      <Icon name="chat" size={22} />
      {unread > 0 && <span aria-hidden="true" className="absolute right-0 top-0 size-3 rounded-full bg-accent ring-2 ring-white dark:ring-[var(--sr-dark-surface)]" />}
    </RoundButton>
  )
}
