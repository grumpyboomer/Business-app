import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Bubble from '../../components/assistant/Bubble'
import { initialsOf } from '../../components/Avatar'
import CallSheet from '../../components/chat/CallSheet'
import Composer, { type ComposerHandle } from '../../components/chat/Composer'
import ContextBar, { timeRange } from '../../components/chat/ContextBar'
import OfferCard from '../../components/chat/OfferCard'
import SavedReplies from '../../components/chat/SavedReplies'
import TranslateLink from '../../components/chat/TranslateLink'
import { markRead, postCard, send, updateCard, useThread } from '../../components/chat/inboxStore'
import { MaskedText, SystemNote, ThreadCard } from '../../components/chat/ThreadCards'
import { usePageChrome, usePageScroller } from '../../components/shell/PageChrome'
import { useShell } from '../../components/shell/ShellContext'
import Emoji from '../../components/ui/Emoji'
import Icon from '../../components/ui/Icon'
import { ownerOfSpace } from '../../data/owners'
import { getSpace } from '../../data/spaces'
import { getVendor } from '../../data/vendors'
import { isDayBooked, LATEST_END, OPEN_FROM, toMinutes } from '../../lib/checkout'
import { DEMO_VIEWERS } from '../../lib/chat/demo'
import { addQuoteToItems, draftOffer, expiryFor, itemsFromQuote, quoteFor, quoteItemsFromText } from '../../lib/chat/offers'
import { dayLabel, hoursLeft, maskLabel, masksContacts, otherParty, replyDeadline } from '../../lib/chat/rules'
import { needsTranslate, viewerLang, type ChatLang } from '../../lib/chat/translate'
import type { ChatCard, ChatRole, Message, Participant, Thread as ChatThread } from '../../lib/chat/types'
import { EMPTY_EMOJI, ROLE_EMOJI, STATUS_EMOJI, VENDOR_EMOJI } from '../../lib/emoji'
import { useJourney } from '../../state/JourneyContext'

/**
 * A person-to-person thread (CH-C, PM-HANDOFF §2.2–§2.4, mocks 06, 08, 10, 11, 12, 14, 15).
 * Routes (added by CH-B): /chat/:threadId · /owner/chat/:threadId · /vendor/chat/:threadId.
 * The viewer is the signed-in demo account's role. The tab bar is hidden; the header and the
 * context bar stay pinned; messages are a `role="log"` that announces each new one.
 * Contacts stay hidden before booking (lock chip); calls are always masked (CallSheet).
 */
export default function Thread() {
  const { threadId } = useParams()
  const { state } = useJourney()
  const role: ChatRole = state.account?.role ?? 'renter'
  const data = useThread(threadId)
  const mine = data && data.thread.participants.some((p) => p.role === role) ? data : null
  usePageChrome({ title: mine ? otherParty(mine.thread, role).name : 'Chat', hideNavBar: true, tabBar: false, footer: false })
  if (!mine) return <Missing role={role} />
  return <ThreadScreen thread={mine.thread} messages={mine.messages} role={role} />
}

const inboxPath = (role: ChatRole) => (role === 'renter' ? '/chat' : `/${role}/chat`)
const first = (name: string) => name.split(' ')[0]
const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

function Missing({ role }: { role: ChatRole }) {
  return (
    <section className="flex min-h-[70svh] flex-col items-center justify-center px-8 text-center" style={{ paddingTop: 'var(--safe-top)' }}>
      <Emoji char={EMPTY_EMOJI.chat} size="hero" />
      <h1 className="mt-3 font-display text-[24px] font-semibold">This chat is not here</h1>
      <p className="mt-1 text-slate">It may belong to another account. Your chats are in the Chat tab.</p>
      <Link to={inboxPath(role)} className="btn-secondary focus-ring mt-5">Open Chat</Link>
    </section>
  )
}

interface Quick {
  label: string
  run: () => void
}

function ThreadScreen({ thread, messages, role }: { thread: ChatThread; messages: Message[]; role: ChatRole }) {
  const navigate = useNavigate()
  const shell = useShell()
  const scroller = usePageScroller()
  const { state, dispatch } = useJourney()
  const composer = useRef<ComposerHandle>(null)
  const [calling, setCalling] = useState(false)
  const other = otherParty(thread, role)
  const c = thread.context
  const space = c.spaceId ? getSpace(c.spaceId) : undefined
  const order = state.vendor.orders.find((o) => o.id === c.orderId || (c.vendorId && o.bookingRef === c.bookingRef && o.vendorId === c.vendorId))
  const masked = masksContacts(thread)
  const ownerName = thread.participants.find((p) => p.role === 'owner')?.name ?? ownerOfSpace(c.spaceId ?? '')?.name ?? 'the host'

  // Read on open and whenever a message arrives while the thread is on screen.
  useEffect(() => {
    markRead(thread.id, role)
  }, [thread.id, role, messages.length])

  // Keep the latest message in view: jump to the end on opening, glide to each new message,
  // and stay pinned to the end while images, fonts or cards change the height (unless the
  // reader has scrolled up). The screen is at least as tall as the scroller, so the composer
  // sits on the bottom edge even when the chat is short.
  const body = useRef<HTMLDivElement>(null)
  const [fill, setFill] = useState<number>()
  useEffect(() => {
    // The shell attaches its scroller after this screen mounts, so wait a frame for it.
    let stop = () => {}
    let frame = 0
    const setUp = () => {
      const el = scroller.current
      const inner = body.current
      if (!el || !inner) {
        frame = requestAnimationFrame(setUp)
        return
      }
      let pinned = true
      const onScroll = () => {
        pinned = el.scrollHeight - el.scrollTop - el.clientHeight < 80
      }
      const ro = new ResizeObserver(() => {
        setFill(el.clientHeight)
        if (pinned) el.scrollTop = el.scrollHeight
      })
      ro.observe(el)
      ro.observe(inner)
      el.addEventListener('scroll', onScroll, { passive: true })
      el.scrollTop = el.scrollHeight
      stop = () => {
        ro.disconnect()
        el.removeEventListener('scroll', onScroll)
      }
    }
    setUp()
    return () => {
      cancelAnimationFrame(frame)
      stop()
    }
  }, [scroller])
  // Glide to each new message.
  const seen = useRef(messages.length)
  useEffect(() => {
    if (messages.length === seen.current) return
    seen.current = messages.length
    const el = scroller.current
    el?.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages.length, scroller])

  const say = (text: string) => send(thread.id, role, text)
  const card = (cardBody: ChatCard, text?: string) => postCard(thread.id, role, cardBody, text)

  // Request to book: Book fills itself in from the question (CH-H, `fromEnquiry`).
  const bookSpace = c.spaceId ?? state.draft?.spaceId
  const requestToBook = () => {
    if (bookSpace) navigate(`/book/${bookSpace}`, { state: { fromEnquiry: thread.id } })
  }

  // Offers and quotes (CH-H): the host or vendor drafts one; the renter asks for one, and in the
  // demo the other side answers with a sent card a moment later.
  const renterText = messages.filter((m) => m.from === 'renter' && m.text).map((m) => m.text).join(' ')
  const vendorQuote = () => quoteFor(quoteItemsFromText(c.vendorId ?? '', `${renterText} ${c.serviceLabel ?? ''}`, c.guests))
  const priceAction = () => {
    if (role === 'owner' && space) {
      const offer = draftOffer(thread, space)
      if (offer) postCard(thread.id, role, offer, undefined, { reply: false })
    } else if (role === 'vendor' && c.vendorId) {
      postCard(thread.id, role, vendorQuote(), undefined, { reply: false })
    } else if (role === 'renter') {
      const isOffer = other.role === 'owner'
      send(thread.id, role, isOffer ? 'Could you send me an offer for these hours?' : 'Could you send me a quote?', { reply: false })
      window.setTimeout(() => {
        const now = new Date()
        const draft = isOffer ? (space ? draftOffer(thread, space) : null) : c.vendorId ? vendorQuote() : null
        if (!draft) return
        postCard(thread.id, other.role, { ...draft, status: 'sent', expiresAt: expiryFor(draft.type, now) }, isOffer ? 'Here is my offer for your hours.' : 'Here is our quote.', { reply: false })
      }, 1600)
    }
  }

  // Accepting: an offer goes on to Book; a quote's items go into the plan for this space.
  const acceptPrice = (m: Message) => {
    if (!m.card || (m.card.type !== 'offer' && m.card.type !== 'quote')) return
    updateCard(m.id, { status: 'accepted' })
    if (m.card.type === 'offer') return requestToBook()
    const quoted = itemsFromQuote(m.card, c.vendorId ?? '')
    if (c.spaceId && state.draft?.spaceId !== c.spaceId) dispatch({ type: 'selectSpace', spaceId: c.spaceId })
    const base = state.draft && (!c.spaceId || state.draft.spaceId === c.spaceId) ? state.draft.items : []
    dispatch({ type: 'updateDraft', patch: { items: addQuoteToItems(base, quoted) } })
  }

  const quick = useMemo(() => quickReplies(thread, role, other, ownerName, { say, card, focus: (t?: string) => composer.current?.focus(t), price: priceAction }), [thread, role, other, ownerName]) // eslint-disable-line react-hooks/exhaustive-deps

  // Why a detail of mine was hidden, shown inline next to the field (not as an error).
  const lastMine = [...messages].reverse().find((m) => m.from === role)
  const hint = masked && lastMine?.masked ? `We hid ${lastMine.masked === 1 ? 'a contact detail' : `${lastMine.masked} contact details`} from your message. Phone numbers, emails and links stay ${maskLabel(thread)}.` : null

  const deadline = role !== 'renter' ? replyDeadline(thread, messages, role) : null
  const otherRead = thread.lastReadAt[other.role] ?? ''
  const lastMineId = lastMine?.id
  // Translate (CH-I): a link under the other side's text when it is not in the viewer's language.
  const lang = viewerLang(messages, role)

  return (
    <div ref={body} className="flex flex-col" style={{ minHeight: fill }}>
      {/* Pinned header and context bar */}
      <div className="sticky top-0 z-20 border-b border-line/60 bg-cloud/95 pb-3 backdrop-blur-md" style={{ paddingTop: 'var(--safe-top)' }}>
        <header className="flex min-h-[var(--nav-h)] items-center gap-2 px-1.5 pt-1">
          <button type="button" onClick={() => shell.goBack()} aria-label="Back to Chat" className="focus-ring pressable inline-flex h-11 shrink-0 items-center rounded-full pe-2 ps-1 text-accent">
            <Icon name="chevron-left" size={24} flipRtl />
            <span className="text-[17px] font-medium">Chat</span>
          </button>
          <Avatar person={other} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-[18px] font-semibold leading-6 text-ink"><bdi>{other.name}</bdi></h1>
            <p className="truncate text-[14px] leading-5 text-slate">{subtitle(thread, role, other)}</p>
          </div>
          {!masked && (
            <button type="button" onClick={() => setCalling(true)} aria-label={`Call ${first(other.name)} through Masa7a`} className="focus-ring pressable grid size-11 shrink-0 place-items-center rounded-full text-accent">
              <Icon name="phone" size={24} />
            </button>
          )}
        </header>
        <ContextBar thread={thread} viewer={role} order={order} renterName={DEMO_VIEWERS.renter.name} />
      </div>

      <div className="flex-1 px-4 pb-4 pt-3">
        {thread.kind === 'ownerVendor' && (
          <p className="mx-auto mb-2 max-w-[88%] text-center text-[15px] leading-[21px] text-slate">
            Only you and {role === 'owner' ? other.name : first(other.name)} see this chat. {first(DEMO_VIEWERS.renter.name)} has her own chat with each of you.
          </p>
        )}
        {role === 'owner' && thread.kind === 'enquiry' && space && <FitCard thread={thread} capacity={space.capacity} />}

        <div role="log" aria-live="polite" aria-relevant="additions" aria-label={`Messages with ${other.name}`} className="flex flex-col gap-2.5">
          {messages.map((m, i) => {
            const day = dayHeading(m.at)
            const showDay = i === 0 || dayHeading(messages[i - 1].at) !== day
            return (
              <Fragment key={m.id}>
                {showDay && <p className="pt-2 text-center text-[13px] font-semibold uppercase tracking-[0.1em] text-slate">{day}</p>}
                <MessageView
                  m={m}
                  thread={thread}
                  role={role}
                  other={other}
                  lang={lang}
                  meta={m.from === 'system' ? null : m.from === role ? (m.id === lastMineId ? `${otherRead >= m.at ? 'Seen' : 'Delivered'} ${clock(m.at)}` : clock(m.at)) : clock(m.at)}
                  onUpdate={(patch) => updateCard(m.id, patch)}
                  onRequestBook={requestToBook}
                  onChangeDates={() => (c.spaceId ? navigate(`/space/${c.spaceId}`) : composer.current?.focus('Could we change the date to '))}
                  onAskChange={() => composer.current?.focus('Could you change ')}
                  onAcceptPrice={() => acceptPrice(m)}
                  onContinue={requestToBook}
                  onAskNew={() => composer.current?.focus(`Could you send a new ${m.card?.type === 'quote' ? 'quote' : 'offer'}?`)}
                />
              </Fragment>
            )
          })}
        </div>

        {deadline && (
          <p className="mx-auto mt-3 w-fit rounded-full bg-mint-tint px-3.5 py-1.5 text-center text-[14px] font-semibold text-ink">
            <Emoji char={STATUS_EMOJI['needs-answer']} />
            Reply within <bdi>{hoursLeft(deadline)} h</bdi>
          </p>
        )}
      </div>

      <Composer
        ref={composer}
        placeholder={role === 'renter' ? 'Message (English or العربية)' : `Reply to ${first(other.name)}`}
        quick={quick.map((q) => q.label)}
        onPick={(label) => quick.find((q) => q.label === label)?.run()}
        onSend={say}
        hint={hint}
        help={<SavedReplies thread={thread} messages={messages} viewer={role} onFill={(t) => composer.current?.focus(t)} />}
      />

      <CallSheet open={calling} onClose={() => setCalling(false)} person={other} />
    </div>
  )
}

function MessageView({
  m, thread, role, other, lang, meta, onUpdate, onRequestBook, onChangeDates, onAskChange, onAcceptPrice, onContinue, onAskNew,
}: {
  m: Message
  thread: ChatThread
  role: ChatRole
  other: Participant
  /** The viewer's language, for the Translate link (CH-I). */
  lang: ChatLang
  meta: string | null
  onUpdate: (patch: Partial<ChatCard>) => void
  onRequestBook: () => void
  onChangeDates: () => void
  onAskChange: () => void
  onAcceptPrice: () => void
  onContinue: () => void
  onAskNew: () => void
}) {
  if (m.from === 'system') {
    const text = m.text ?? ''
    if (thread.kind === 'enquiry' && /^Asked before booking/.test(text)) {
      const asker = thread.participants.find((p) => p.role === 'renter')
      const who = role === 'renter' ? `You asked ${first(other.name)}` : `${first(asker?.name ?? 'The guest')} asked`
      return <SystemNote plain text={`${who} before booking. Nothing is held yet.`} />
    }
    if (/^Booking confirmed/.test(text) && role === 'renter') return <SystemNote text={`${text} · chat with ${first(other.name)} here`} />
    return <SystemNote text={text} />
  }
  const mine = m.from === role
  // The other side's draft offer or quote stays private until it is sent.
  const price = m.card && (m.card.type === 'offer' || m.card.type === 'quote') ? m.card : null
  if (price && !mine && price.status === 'draft') return null
  const text: ReactNode = m.text ? (
    <Bubble from={mine ? 'you' : 'bot'} lang={m.lang ?? 'en'} meta={m.card ? undefined : meta ? <bdi>{meta}</bdi> : undefined}>
      <MaskedText text={m.text} thread={thread} />
    </Bubble>
  ) : null
  // Only a tap translates (CH-I); the message itself never changes.
  const bubble: ReactNode = text && needsTranslate(m, role, lang) ? (
    <div className="flex flex-col">
      {text}
      <TranslateLink message={m} to={lang} />
    </div>
  ) : text
  if (!m.card) return bubble
  return (
    <div className="flex flex-col gap-2">
      {bubble}
      {price ? (
        <OfferCard
          card={price}
          viewer={role}
          from={m.from}
          senderName={mine ? '' : other.name}
          renterName={thread.participants.find((p) => p.role === 'renter')?.name ?? 'The guest'}
          vendorId={thread.context.vendorId}
          onSend={() => onUpdate({ status: 'sent', expiresAt: expiryFor(price.type, new Date()) })}
          onChange={(next) => onUpdate({ lines: next.lines, totalSAR: next.totalSAR })}
          onAccept={onAcceptPrice}
          onContinue={onContinue}
          onAskNew={onAskNew}
        />
      ) : (
        <ThreadCard message={m} thread={thread} viewer={role} otherName={other.name} onUpdate={onUpdate} onRequestBook={onRequestBook} onChangeDates={onChangeDates} onAskChange={onAskChange} />
      )}
      {meta && <span className={`px-3 text-[13px] leading-[18px] text-slate ${mine ? 'text-end' : ''}`}><bdi>{meta}</bdi></span>}
    </div>
  )
}

/** "Today", "Yesterday", a weekday within the week, otherwise "Thu 17 Dec". */
function dayHeading(iso: string): string {
  const d = new Date(iso)
  const today = new Date()
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((start(today) - start(d)) / 86_400_000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return d.toLocaleDateString('en-GB', { weekday: 'long' })
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** People get a circle, businesses (vendors) a rounded square (PM-HANDOFF §2.1). */
function Avatar({ person }: { person: Participant }) {
  const initials = initialsOf(person.name)
  const tone = person.role === 'owner' ? 'bg-mint-tint' : person.role === 'vendor' ? 'bg-sky-tint' : 'bg-accent-tint'
  return (
    <span aria-hidden="true" className={`grid size-11 shrink-0 place-items-center text-[15px] font-semibold text-ink ${tone} ${person.role === 'vendor' ? 'rounded-[12px]' : 'rounded-full'}`}>
      {initials}
    </span>
  )
}

const VENDOR_TYPE_LABEL = (t: string) => (t === 'av' ? 'Sound and AV' : t === 'photo-video' ? 'Photo and video' : t[0]!.toUpperCase() + t.slice(1))

/** "🔑 Host · MS7-2048", "🖨️ Printing · MS7-2048", "🎈 Guest · ID checked", "🔑 Host · replies within a few hours". */
function subtitle(thread: ChatThread, viewer: ChatRole, other: Participant): ReactNode {
  const ref = thread.context.bookingRef
  let emoji: string | undefined
  let label: string
  let tail: string
  if (other.role === 'vendor') {
    const type = getVendor(other.id)?.types[0]
    if (viewer === 'renter' && type) {
      emoji = VENDOR_EMOJI[type]
      label = VENDOR_TYPE_LABEL(type)
    } else {
      emoji = ROLE_EMOJI.vendor
      label = 'Vendor'
    }
    const hours = getVendor(other.id)?.replyHours
    tail = ref ?? (hours ? `replies within ${hours} h` : 'replies within a day')
  } else if (other.role === 'owner') {
    emoji = ROLE_EMOJI.owner
    label = 'Host'
    const responds = ownerOfSpace(thread.context.spaceId ?? '')?.responds
    tail = ref ?? (responds ? responds.replace(/^Usually /, '') : 'replies within a day')
  } else {
    emoji = ROLE_EMOJI.renter
    label = viewer === 'owner' ? 'Guest' : 'Renter'
    tail = ref ?? 'ID checked'
  }
  return <><Emoji char={emoji} />{label} · <bdi>{tail}</bdi></>
}

/** Owner's check on a question (mock 08): free on the calendar, fits, within the opening hours. */
function FitCard({ thread, capacity }: { thread: ChatThread; capacity: number }) {
  const c = thread.context
  const free = c.date && c.spaceId ? !isDayBooked(c.spaceId, c.date) : null
  const fits = c.guests ? c.guests <= capacity : null
  const inHours = c.startTime ? toMinutes(c.startTime) >= toMinutes(OPEN_FROM) && (!c.endTime || toMinutes(c.endTime) <= toMinutes(LATEST_END)) : null
  const ok = free !== false && fits !== false && inHours !== false
  const title = free === false ? 'You have a booking that day' : free ? 'Free on your calendar' : 'Date not chosen yet'
  const bits = [
    c.guests ? (fits ? `Fits ${c.guests} of ${capacity} guests` : `${c.guests} guests, more than ${capacity}`) : null,
    inHours === null ? null : inHours ? 'within your hours' : `outside ${OPEN_FROM}–${LATEST_END}`,
  ].filter(Boolean).join(' · ')
  return (
    <section aria-label="Does it fit" className="mb-2 flex items-center gap-3 rounded-card border border-line bg-white p-4">
      <span aria-hidden="true" className={`grid size-11 shrink-0 place-items-center rounded-full ${ok ? 'bg-mint-tint text-accent' : 'bg-ink/8 text-ink'}`}>
        <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          {ok ? <path d="M3.5 8.5l3 3 6-6.5" /> : <path d="M8 4v5M8 12h.01" />}
        </svg>
      </span>
      <div className="min-w-0">
        <p className="font-display text-[17px] font-semibold leading-6">{title}</p>
        {bits && <p className="text-[15px] text-slate">{bits}</p>}
      </div>
    </section>
  )
}

/**
 * Quick replies per side and thread kind (mocks 06, 08, 10, 11, 12, 15; today's HOST_TOPICS and
 * the VendorOrderDetail sheet lines). Some send words; some post a card or open the field.
 */
function quickReplies(
  t: ChatThread,
  role: ChatRole,
  other: Participant,
  ownerName: string,
  act: { say: (s: string) => void; card: (c: ChatCard, text?: string) => void; focus: (t?: string) => void; price: () => void },
): Quick[] {
  const c = t.context
  const { say, card, focus, price } = act
  const q = (label: string, run: () => void = () => say(label)): Quick => ({ label, run })
  const accessDetails = () =>
    card({ type: 'access', title: 'Access details sent', detail: `Gate B · loading bay · lift from ${c.startTime ?? '15:00'} · on-site contact: ${first(ownerName)}` })
  const somethingElse = q('Something else', () => focus())

  if (role === 'renter') {
    if (t.kind === 'enquiry') {
      return other.role === 'vendor'
        ? [q('Thanks'), q('Can you send a quote?', price), q('What do you need from us?'), q('How long does set-up take?'), somethingElse]
        : [q('Thanks'), q('Can you send an offer?', price), q('Is parking free?'), q('Can we bring a cake?'), somethingElse]
    }
    if (other.role === 'vendor') return [q('Looks great'), q('Bigger logo', () => say('Could you make the logo bigger?')), q('What time do you arrive?'), somethingElse]
    return [
      q('Early set-up', () => card({ type: 'changeRequest', title: 'Early set-up from 3:00 pm', detail: 'No extra charge.', status: 'pending' }, `Could we start setting up at 3 pm, ${first(other.name)}?`)),
      q('Extra chairs', () => say('Could we have 10 extra chairs?')),
      q('Parking', () => say('Where can our guests park?')),
      q('Directions', () => say('Which entrance should guests use?')),
      somethingElse,
    ]
  }
  if (role === 'owner') {
    if (t.kind === 'enquiry') {
      const day = c.date ? dayLabel(c.date) : null
      const free = c.date && c.spaceId ? !isDayBooked(c.spaceId, c.date) : true
      return [
        ...(day && free
          ? [q('Yes, it’s free', () => card({ type: 'availability', date: c.date!, free: true, detail: `Send a request when you are ready. ${first(ownerName)} has 24 h to accept, and you pay only then.` }, `Yes, ${day} is free${timeRange(c.startTime, c.endTime) ? ` for ${timeRange(c.startTime, c.endTime)}` : ''}.`))]
          : []),
        q('Send an offer', price),
        q('Suggest a date', () => focus('Could you do ')),
        somethingElse,
      ]
    }
    if (t.kind === 'ownerVendor') return [q('Send access details', accessDetails), q('Approve visit', () => say(`Visit approved for ${c.startTime ?? '15:00'}. See you then.`)), q('Suggest a time', () => focus('Could you come at ')), somethingElse]
    return [q('Send access details', accessDetails), q('See you on the day'), q('Parking', () => say('Guests can park in the visitor bays by the main gate.')), somethingElse]
  }
  // vendor
  if (t.kind === 'enquiry') return [q('Send a quote', price), q('Yes, we can'), q('Need the logo file', () => say('Could you send your logo file?')), q('Busy that day', () => say('Sorry, we are fully booked that day.')), somethingElse]
  if (t.kind === 'ownerVendor') return [q('I’m 10 minutes away'), q('I’m at the gate'), q('Set-up is done'), somethingElse]
  return [q('Proof coming soon', () => say('The proof is coming today.')), q('On my way'), q('Set-up is done'), somethingElse]
}
