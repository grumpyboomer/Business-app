import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AiPinnedRow from '../../components/chat/AiPinnedRow'
import ThreadRow from '../../components/chat/ThreadRow'
import { syncBookings, useInbox, useUnreadTotal } from '../../components/chat/inboxStore'
import LargeTitle from '../../components/shell/LargeTitle'
import { NavBarAction, usePageChrome } from '../../components/shell/PageChrome'
import Sheet from '../../components/shell/Sheet'
import { getSpace } from '../../data/spaces'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import EmptyState from '../../components/ui/EmptyState'
import Icon from '../../components/ui/Icon'
import IconButton from '../../components/ui/IconButton'
import { DEMO_VIEWERS } from '../../lib/chat/demo'
import { INBOX_FILTERS, inboxSections, matchesFilter, otherParty, replyDeadline } from '../../lib/chat/rules'
import type { ChatRole, InboxFilter, Message, Thread } from '../../lib/chat/types'
import { useJourney } from '../../state/JourneyContext'
import '../../styles/chat-inbox.css'

/**
 * Chat (CH-B, PM-HANDOFF §2.1 and §3.1): the inbox of each role, at /chat, /owner/chat and
 * /vendor/chat. Large title, search, filter chips, the pinned Masa7a assistant, then the person-to-
 * person threads in sections (renter: by booking, then questions; owner and vendor: "Needs your
 * reply" first). First run shows the empty state under the pinned assistant.
 * Threads come from components/chat/inboxStore.ts (CH-A); a row opens /…/chat/:threadId (CH-C).
 */
export default function ChatInbox({ role }: { role: ChatRole }) {
  usePageChrome({ title: 'Chat' })
  const navigate = useNavigate()
  const { state } = useJourney()
  const inbox = useInbox()
  const unreadTotal = useUnreadTotal(role)
  const viewer = DEMO_VIEWERS[role]
  const [filter, setFilter] = useState<InboxFilter>('all')
  const [query, setQuery] = useState('')
  const [composeOpen, setComposeOpen] = useState(false)

  // Threads for bookings made during the demo (host, each vendor, owner ↔ vendor). Writes only when new.
  useEffect(() => {
    syncBookings(state.bookings, state.vendor.orders)
  }, [state.bookings, state.vendor.orders])

  const byId = useMemo(() => new Map(inbox.threads.map((t) => [t.id, t])), [inbox.threads])
  const sections = useMemo(() => inboxSections(inbox.threads, inbox.messages, viewer), [inbox, viewer])
  const hasThreads = sections.length > 0
  const q = query.trim().toLowerCase()
  const shown = sections
    .map((s) => ({
      ...s,
      threads: s.ids
        .map((id) => byId.get(id))
        .filter((t): t is Thread => Boolean(t) && matchesFilter(t!, filter, inbox.messages, role) && matchesQuery(t!, q, role)),
    }))
    .filter((s) => s.threads.length > 0)
  const nudges = nudgesFor(role, inbox.threads, inbox.messages, unreadTotal, hasThreads)

  return (
    <section className="pb-8">
      <NavBarAction>
        <IconButton label="New message" onClick={() => setComposeOpen(true)}>
          <Icon name="compose" size={22} className="text-accent" />
        </IconButton>
      </NavBarAction>
      <LargeTitle>Chat</LargeTitle>

      <div className="px-4">
        <label className="relative block">
          <span className="sr-only">Search chats</span>
          <Icon name="search" size={20} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-slate" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, spaces, MS7-…"
            enterKeyHint="search"
            className="h-11 w-full rounded-[12px] border border-line bg-white ps-11 pe-3 text-[17px] text-ink placeholder:text-slate"
          />
        </label>
      </div>

      <div role="group" aria-label="Show" className="mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {INBOX_FILTERS[role].map((f) => (
          <Chip key={f.id} selected={filter === f.id} tone="ink" onClick={() => setFilter(f.id)} className="shrink-0">
            {f.label}
            {f.id === 'unread' && unreadTotal > 0 && <span className="ms-1.5 font-bold tabular-nums text-accent">{unreadTotal}</span>}
          </Chip>
        ))}
      </div>

      <div className="mt-4">
        <AiPinnedRow role={role} nudges={nudges} />
      </div>

      {!hasThreads ? (
        <EmptyState
          emoji="empty.chat"
          card={false}
          className="mt-6"
          title="No messages yet"
          body={EMPTY_BODY[role]}
          action={
            <Button variant="secondary" block onClick={() => navigate(EMPTY_ACTION[role].to)}>
              {EMPTY_ACTION[role].label}
            </Button>
          }
        />
      ) : shown.length === 0 ? (
        <EmptyState
          emoji="empty.search"
          card={false}
          className="mt-6"
          title={q ? 'No chats match' : 'Nothing here'}
          body={q ? 'Try a name, a space or a booking reference.' : 'Pick another filter to see more chats.'}
        />
      ) : (
        shown.map((s) => (
          <section key={s.key} className="mt-6 px-4" aria-labelledby={`chat-sec-${s.key}`}>
            <h2 id={`chat-sec-${s.key}`} className="label mb-2 px-0.5 text-slate">{s.title}</h2>
            <ul className="card overflow-hidden border border-line">
              {s.threads.map((t, i) => (
                <li key={t.id} className="relative">
                  {i > 0 && <span className="absolute end-0 start-[76px] top-0 h-px bg-line" aria-hidden="true" />}
                  <ThreadRow thread={t} messages={inbox.messages} viewer={role} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <Sheet open={composeOpen} onClose={() => setComposeOpen(false)} title="New message">
        <div className="px-5 pb-6">
          <p className="text-[15px] leading-[21px] text-slate">{COMPOSE_BODY[role]}</p>
          <Button variant="secondary" block className="mt-4" onClick={() => { setComposeOpen(false); navigate(EMPTY_ACTION[role].to) }}>
            {EMPTY_ACTION[role].label}
          </Button>
        </div>
      </Sheet>
    </section>
  )
}

const EMPTY_BODY: Record<ChatRole, string> = {
  renter: 'Ask a host about a space, or a vendor about a service. When you book, a chat with each of them appears here.',
  owner: 'When a guest asks about one of your spaces or books it, the chat appears here.',
  vendor: 'When a renter asks about your services or an order comes in, the chat appears here.',
}

const EMPTY_ACTION: Record<ChatRole, { label: string; to: string }> = {
  renter: { label: 'Explore spaces', to: '/' },
  owner: { label: 'Open requests', to: '/owner/requests' },
  vendor: { label: 'Open orders', to: '/vendor/orders' },
}

const COMPOSE_BODY: Record<ChatRole, string> = {
  renter: 'To ask a host, open a space and tap Ask. To ask a vendor, tap Ask on an add-on. Your number stays hidden until you book.',
  owner: 'Chats start when a guest asks or books, or when a vendor’s order is accepted. Open a request to message the guest.',
  vendor: 'Chats start when a renter asks or an order comes in. Open an order to message the renter or the host.',
}

/** Name, the space, the vendor or the booking reference. */
function matchesQuery(t: Thread, q: string, role: ChatRole): boolean {
  if (!q) return true
  const c = t.context
  const hay = [otherParty(t, role).name, c.bookingRef, c.serviceLabel, c.spaceId ? getSpace(c.spaceId)?.name : undefined]
  return hay.some((h) => h?.toLowerCase().includes(q))
}

/** Up to two nudges for the pinned assistant (proposal mocks 01–03 and 13). */
function nudgesFor(role: ChatRole, threads: Thread[], msgs: Message[], unread: number, hasThreads: boolean): string[] {
  const viewer = DEMO_VIEWERS[role]
  const mine = threads.filter((t) => t.participants.some((p) => p.id === viewer.id))
  const asking = mine.find((t) => t.kind === 'enquiry' && replyDeadline(t, msgs, role) !== null)
  const first = asking ? otherParty(asking, role).name.split(' ')[0] : null
  if (role === 'renter') {
    if (!hasThreads) return ['Spaces in Khobar this weekend?', 'Event for 100 guests?']
    return [unread > 0 ? `${unread} ${unread === 1 ? 'reply waits' : 'replies wait'} for you` : 'What changed on my booking?', 'What do I bring on the day?']
  }
  if (role === 'owner') return [first ? `Draft a reply to ${first}` : 'Draft a reply', 'Share Gate B details']
  return [first ? `Draft a quote for ${first}` : 'Draft a quote', 'Who is on site at 3?']
}
