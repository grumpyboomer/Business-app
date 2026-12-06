import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import AiOrb from '../components/ai/AiOrb'
import AiTag from '../components/ai/AiTag'
import WhySheet, { type WhyRow } from '../components/ai/WhySheet'
import ChatThread from '../components/assistant/ChatThread'
import { addBotReply, addNote, markActionDone, markAssistantSeen, resetChat, sendMessage, useChat } from '../components/assistant/chatStore'
import { createEnquiry, getInbox, postCard } from '../components/chat/inboxStore'
import QuickReplies from '../components/assistant/QuickReplies'
import { useBanner } from '../components/shell/Banner'
import { NavBarAction, usePageChrome, usePageScroller } from '../components/shell/PageChrome'
import { useReduceMotion } from '../components/shell/ReduceMotion'
import IconButton from '../components/ui/IconButton'
import { useRenterBookings } from '../components/pass/bookingStatus'
import { passTimes } from '../components/pass/passData'
import { CHOICE_GROUPS, type ChoiceGroupId } from '../config/occasions'
import { ownerOfSpace } from '../data/owners'
import { getSpace } from '../data/spaces'
import { getVendor } from '../data/vendors'
import { assistantLive } from '../lib/aiAssistant'
import { formatDay, QUICK_REPLIES, RULE_LABEL, type AssistantAction, type AssistantReply, type BookingSummary } from '../lib/assistant'
import { DEMO_VIEWERS } from '../lib/chat/demo'
import { hostThreadId, threadPath } from '../lib/chat/rules'
import { confirmedBreakdown, type ConfirmedBooking } from '../lib/journey'
import { statusPill, type VendorOrder } from '../lib/vendorOrders'
import { useJourney } from '../state/JourneyContext'
import Sparkle from '../components/ai/Sparkle'

/**
 * The Masa7a assistant, the pinned first thread of Chat (CH-D, 5 Dec 2026; route /chat/assistant,
 * registered by CH-B, with /assistant redirecting there). AI feature, scripted in the alpha. A chat in Aurora brand
 * colours with quick replies, example-space cards that morph into the space page, and demo
 * actions (start a booking, change its date, ask the owner) that run only when tapped.
 * Open questions are answered live by Claude when a key is set on the server (lib/aiAssistant.ts);
 * actions, hand-offs and every reply while offline come from the scripted rules in lib/assistant.ts.
 *
 * It never pretends to be the host. "Ask the owner" sends a change request card into the renter ↔ host
 * thread (components/chat/inboxStore.ts), or a question when there is no booking yet; the host answers there.
 */

/** The demo host approves a change request after 3.5 s (lib/chat/demoReplies.ts); the AI note follows. */
const HOST_ANSWER_MS = 3700

export default function Assistant() {
  usePageChrome({ title: 'Masa7a assistant', footer: false })
  const chat = useChat()
  const { state, dispatch } = useJourney()
  const navigate = useNavigate()
  const banner = useBanner()
  const scroller = usePageScroller()
  const reduced = useReduceMotion()
  const [draft, setDraft] = useState('')
  const [why, setWhy] = useState<AssistantReply | null>(null)
  const first = useRef(true)
  const [live, setLive] = useState(false)
  useEffect(() => {
    let on = true
    void assistantLive().then((v) => on && setLive(v))
    return () => {
      on = false
    }
  }, [])
  const busy = chat.typing || chat.streaming
  const lastText = chat.messages.at(-1)
  const lastLength = lastText?.from === 'bot' ? lastText.reply.text.join('').length : 0

  // Keep the newest message in view: jump on arrival, glide afterwards.
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: first.current || reduced ? 'auto' : 'smooth' })
    first.current = false
  }, [chat.messages.length, chat.typing, lastLength, scroller, reduced])

  // Seen while open: the pinned row in Chat loses its badge.
  useEffect(() => {
    markAssistantSeen()
  }, [chat.messages.length])

  // Upcoming confirmed bookings (BK-B, P0-3): the chat answers about them and never changes them.
  const location = useLocation()
  const bookingRef = (location.state as { bookingRef?: string } | null)?.bookingRef ?? null
  const { upcoming } = useRenterBookings()
  const bookings = useMemo(() => upcoming.map((b) => summarise(b, state.vendor.orders)), [upcoming, state.vendor.orders])
  const ctx = { draftSpaceId: state.draft?.spaceId ?? null, lastSpaceId: chat.lastSpaceId, bookings, bookingRef }

  // An old "Message host" link (state.bookingRef) now opens the host thread in Chat instead.
  useEffect(() => {
    if (!bookingRef) return
    const b = upcoming.find((x) => x.reference === bookingRef)
    const id = b ? hostThreadId(b) : null
    if (id && getInbox().threads.some((t) => t.id === id)) navigate(threadPath('renter', id), { replace: true })
  }, [bookingRef, upcoming, navigate])
  const send = (text: string) => {
    if (!text.trim() || busy) return
    sendMessage(text, ctx)
    setDraft('')
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    send(draft)
  }

  const quick = useMemo(() => {
    const lastBot = [...chat.messages].reverse().find((m) => m.from === 'bot')
    const follow = lastBot && lastBot.from === 'bot' ? (lastBot.reply.followUps ?? []) : []
    const own = bookings.length > 0 ? ['What does my booking include?'] : []
    return [...new Set([...follow, ...own, ...QUICK_REPLIES])]
  }, [chat.messages, bookings.length])

  const runAction = (messageId: number, action: AssistantAction) => {
    markActionDone(messageId)
    if (action.kind === 'startBooking') {
      const space = getSpace(action.spaceId)
      dispatch({ type: 'selectSpace', spaceId: action.spaceId })
      if (action.date) dispatch({ type: 'updateDraft', patch: { date: action.date } })
      addNote(`Booking started · ${space?.name ?? 'the space'}${action.date ? ` · ${formatDay(action.date)}` : ''}`)
      navigate(`/book/${action.spaceId}`)
      return
    }
    if (action.kind === 'setDate') {
      // Only ever the plan in progress: a confirmed booking is changed by a request to the host, never here.
      dispatch({ type: 'updateDraft', patch: { date: action.date } })
      addNote(`Date changed in your plan · ${formatDay(action.date)}`)
      return
    }
    if (action.kind === 'openBooking') {
      navigate(`/bookings/${action.ref}`)
      return
    }
    sendToHost(action)
  }

  /** "Ask the owner": a change request card in the host thread, or a question when there is no booking. */
  const sendToHost = (action: Extract<AssistantAction, { kind: 'askOwner' }>) => {
    const owner = ownerOfSpace(action.spaceId)
    const space = getSpace(action.spaceId)
    const renter = { ...DEMO_VIEWERS.renter, name: state.account?.name ?? DEMO_VIEWERS.renter.name }
    const thread = action.threadId ? getInbox().threads.find((t) => t.id === action.threadId) : undefined
    if (thread && action.bookingRef) {
      postCard(thread.id, 'renter', { type: 'changeRequest', title: action.request, detail: `A change request on ${action.bookingRef}.`, status: 'pending' })
      addNote(`Sent to ${action.host} in your chat`)
      addBotReply({
        lang: 'en',
        rule: 'ask-owner',
        text: [`Sent to ${action.host} in your chat about ${action.bookingRef}. ${action.host} answers there, and nothing changes until the host approves.`],
        link: { to: threadPath('renter', thread.id), label: `Open chat with ${action.host}` },
      })
      const to = threadPath('renter', thread.id)
      window.setTimeout(() => {
        banner.show({ title: `${action.host} approved your request`, body: `${action.request} · ${action.bookingRef}`, icon: 'check', to, duration: 5000 })
        addBotReply({ lang: 'en', rule: 'ask-owner', text: [`${action.host} approved: ${action.request.toLowerCase()}. It is on the card in your chat.`], link: { to, label: 'See it in Chat' } }, { nudge: true })
      }, HOST_ANSWER_MS)
      return
    }
    if (!owner) {
      addNote('This space has no host to ask yet')
      return
    }
    const d = state.draft?.spaceId === action.spaceId ? state.draft : null
    const id = createEnquiry({
      from: renter,
      to: { role: 'owner', id: owner.id, name: owner.name },
      context: { spaceId: action.spaceId, date: d?.date ?? state.brief?.date ?? undefined, startTime: d?.startTime ?? undefined, guests: d?.guests ?? state.brief?.guests ?? null, occasion: d?.occasion ?? null },
      text: action.request,
    })
    addNote(`Question sent to ${action.host}`)
    addBotReply({
      lang: 'en',
      rule: 'ask-owner',
      text: [`Sent to ${action.host}, the host of ${space?.name ?? 'the space'}, as a question. Nothing is booked or held.`],
      link: { to: threadPath('renter', id), label: `Open chat with ${action.host}` },
    })
  }

  return (
    <div className="flex flex-col" style={{ minHeight: 'calc(100lvh - var(--nav-h) - var(--safe-top) - var(--page-bottom))' }}>
      <NavBarAction>
        <IconButton label="New chat" onClick={resetChat}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 20l1.2-3.6A8 8 0 1 1 8 19.3L4 20Z" stroke="currentColor" strokeWidth="1.9" fill="none" strokeLinejoin="round" />
            <path d="M12 8.5v7M8.5 12h7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          </svg>
        </IconButton>
      </NavBarAction>

      <div className="mx-4 mt-1 flex items-center gap-3 rounded-[16px] border border-line bg-white p-3">
        <AiOrb working={busy} size={36} />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-[16px] font-semibold text-ink">
            Masa7a assistant <AiTag />
          </p>
          <p className="text-[13px] leading-[18px] text-slate">
            {live ? 'AI replies can be wrong. The team confirms bookings and permits.' : <>Prepared answers in the preview, not a live <Sparkle />. The team confirms bookings and permits.</>}
          </p>
        </div>
      </div>

      <div className="flex-1 px-4 pb-3 pt-4">
        <ChatThread messages={chat.messages} typing={chat.typing} onAction={runAction} onWhy={setWhy} />
      </div>

      <div className="sticky bottom-0 z-10 border-t border-line bg-cloud/95 px-4 pt-2.5 backdrop-blur-md" style={{ paddingBottom: 'max(var(--safe-bottom), 10px)' }}>
        <QuickReplies items={quick} onPick={send} disabled={busy} />
        <form onSubmit={submit} className="flex items-center gap-2 pb-1">
          <label htmlFor="chat-input" className="sr-only">
            Message
          </label>
          <input
            id="chat-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            dir="auto"
            enterKeyHint="send"
            placeholder="Message (English or العربية)"
            autoComplete="off"
            className="input h-11 min-w-0 flex-1 rounded-full px-4 text-[16px]"
          />
          <button
            type="submit"
            disabled={!draft.trim() || busy}
            aria-label="Send"
            className="focus-ring grid size-11 shrink-0 place-items-center rounded-full text-deep transition-opacity duration-150 disabled:opacity-40"
            style={{ backgroundImage: 'var(--sr-gradient-aurora)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 19V5M6 11l6-6 6 6" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </form>
      </div>

      <WhySheet
        open={why !== null}
        onClose={() => setWhy(null)}
        title="Why this answer"
        summary={why ? (why.rule === 'live' ? 'Written by Claude, an AI model, from the Masa7a space list and prices.' : `Answered by a prepared rule: ${RULE_LABEL[why.rule].toLowerCase()}.`) : ''}
        rows={why ? whyRows(why) : []}
        note={why?.rule === 'live' ? 'AI replies can be wrong. The Masa7a team confirms bookings and permits.' : <>Prepared rules, not a live <Sparkle />. It can be wrong.</>}
      />
    </div>
  )
}

/** What the chat needs to know about a booking: picks by name, add-ons and each vendor's state. */
function summarise(b: ConfirmedBooking, orders: VendorOrder[]): BookingSummary {
  const picks = (Object.entries(b.choices ?? {}) as [ChoiceGroupId, string[] | undefined][]).flatMap(([gid, ids]) => {
    const g = CHOICE_GROUPS[gid]
    const names = (ids ?? []).map((id) => g?.options.find((o) => o.id === id)?.label).filter(Boolean)
    return g && names.length ? [`${g.label}: ${names.join(', ')}`] : []
  })
  let addOns: string[] = []
  try {
    addOns = confirmedBreakdown(b).addOnLines.filter((l) => !l.id.startsWith('group:') && !l.id.startsWith('extra:')).map((l) => l.label)
  } catch {
    addOns = []
  }
  const vendors = orders
    .filter((o) => o.bookingRef === b.reference)
    .map((o) => ({ name: getVendor(o.vendorId)?.name ?? 'A vendor', state: statusPill(o, 'renter').label }))
  return {
    reference: b.reference,
    spaceId: b.spaceId,
    date: b.date,
    startTime: b.startTime,
    endTime: passTimes(b).end,
    occasion: b.occasion ?? null,
    guests: b.guests,
    status: 'confirmed',
    picks,
    addOns,
    vendors,
  }
}

function whyRows(reply: AssistantReply): WhyRow[] {
  if (reply.rule === 'live') {
    const rows: WhyRow[] = [{ label: RULE_LABEL.live, met: true, detail: 'Claude Opus 5.5' }]
    if (reply.spaces) rows.push({ label: `${reply.spaces.length} ${reply.spaces.length === 1 ? 'space' : 'spaces'} shown`, met: true, detail: 'Picked by the AI from the real space list' })
    rows.push({ label: 'Final permit advice', met: false, detail: 'The Masa7a team confirms permits' })
    rows.push({ label: 'Bookings and payments', met: false, detail: 'Happen in the app, never in the chat' })
    return rows
  }
  const rows: WhyRow[] = [{ label: RULE_LABEL[reply.rule], met: reply.rule !== 'fallback', detail: reply.matched ? `Matched “${reply.matched}”` : undefined }]
  if (reply.spaces) rows.push({ label: `${reply.spaces.length} ${reply.spaces.length === 1 ? 'space' : 'spaces'} shown`, met: true, detail: 'Ranked by the same rules as Matches' })
  if (reply.rule === 'permits') rows.push({ label: 'Final permit advice', met: false, detail: 'The Masa7a team confirms permits' })
  if (reply.handoff) rows.push({ label: 'Passed to a person', met: true })
  if (reply.action) rows.push({ label: 'Acts only when you tap', met: true, detail: reply.action.label })
  rows.push({ label: 'Live AI model', met: false, detail: 'This reply was prepared, not written live' })
  return rows
}
