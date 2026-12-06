import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import Avatar from '../Avatar'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import Emoji from '../ui/Emoji'
import Icon from '../ui/Icon'
import type { SpaceType } from '../../config/business'
import { OCCASIONS, OCCASION_IDS, occasionForEvent, type OccasionId } from '../../config/occasions'
import { firstName, ownerOfSpace } from '../../data/owners'
import { getSpace } from '../../data/spaces'
import { getVendor } from '../../data/vendors'
import type { VendorType } from '../../data/vendorTypes'
import { endTimeOf, shortDate } from '../../lib/checkout'
import { DEMO_VIEWERS } from '../../lib/chat/demo'
import { maskContacts } from '../../lib/chat/rules'
import type { ThreadContext } from '../../lib/chat/types'
import { SPACE_EMOJI, VENDOR_EMOJI, emojiFor } from '../../lib/emoji'
import { useJourney } from '../../state/JourneyContext'
import { createEnquiry } from './inboxStore'

/**
 * Ask before booking (CH-E, PM-HANDOFF §2.2, mocks 05 and 07). A sheet with:
 * - an enquiry card prefilled from the plan (the booking draft for this space, else the brief),
 *   with a Change link; the host or vendor sees these with the question;
 * - quick questions that suit the space type or the vendor type (a tap fills the text box);
 * - the lock line (contacts stay hidden until booked);
 * - Send question: createEnquiry() opens or reopens the question thread, then /chat/:threadId.
 * Nothing is held or paid. A visitor who is not signed in goes to sign-in first.
 *
 * Use it through the hook:  const ask = useAskSheet()  →  ask.open({ kind: 'host', spaceId })  and render {ask.sheet}.
 */

export type AskTarget =
  /** The space's host. `spaceIds`: offer a space picker (owner profile). */
  | { kind: 'host'; spaceId: string; spaceIds?: string[] }
  /** A vendor, about one service (an add-on row). */
  | { kind: 'vendor'; vendorId: string; serviceLabel: string; serviceId?: string; spaceId?: string | null }

/** Opens the Ask sheet from any screen. Signed-out visitors are sent to sign-in instead. */
export function useAskSheet(): { open: (t: AskTarget) => void; sheet: ReactNode } {
  const navigate = useNavigate()
  const { state } = useJourney()
  const [target, setTarget] = useState<AskTarget | null>(null)
  const open = (t: AskTarget) => {
    if (!state.account) navigate('/welcome')
    else setTarget(t)
  }
  return { open, sheet: <AskSheet target={target} onClose={() => setTarget(null)} /> }
}

// ---------- Wording ----------

/** Short category names for vendor types (Ask sheet, People on this booking). */
export const VENDOR_TYPE_LABEL: Record<VendorType, string> = {
  printing: 'Printing',
  signage: 'Signs',
  branding: 'Branding',
  decor: 'Decor',
  flowers: 'Flowers',
  catering: 'Catering',
  coffee: 'Coffee',
  av: 'Sound and screens',
  lighting: 'Lighting',
  'photo-video': 'Photo and video',
  furniture: 'Furniture',
  cleaning: 'Cleaning',
  security: 'Security',
  entertainment: 'Entertainment',
}

/** "16:00" → "4 pm", "09:30" → "9:30 am". */
function clock(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number)
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${hour}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 || h === 24 ? 'am' : 'pm'}`
}

const minus = (hhmm: string, hours: number) => {
  const [h, m] = hhmm.split(':').map(Number)
  const t = Math.max(0, h * 60 + m - hours * 60)
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

const SPACE_QUESTIONS: Record<SpaceType, string[]> = {
  warehouse: ['Is there a loading bay?', 'Is the hall air-conditioned?', 'Can we bring a caterer?'],
  shop: ['Can we put a sign outside?', 'Can we play music inside?', 'Can we bring a caterer?'],
  rooftop: ['Is there shade before sunset?', 'Is there a lift for our equipment?', 'Can we play music until 10 pm?'],
  cafe: ['Can we have the whole café?', 'Can we bring our own cake?', 'Is there a family area?'],
  farm: ['Is there shade for the guests?', 'Can we bring a caterer?', 'Is there a prayer area?'],
  heritage: ['Can we take photos inside?', 'Can we bring a caterer?', 'Is there a prayer area?'],
  office: ['Is there a screen and a clicker?', 'Can we bring a caterer?', 'Is there a prayer room?'],
  'beach-house': ['Is the pool area private?', 'Can we bring a caterer?', 'Is the beach private?'],
  studio: ['Which lights and backdrops are included?', 'Is there a changing room?', 'Can we bring our own crew?'],
}

/** Four questions for the space: two from its type, set-up time, parking for the guests. */
function hostQuestions(type: SpaceType, ctx: ThreadContext): string[] {
  const [a, b, c] = SPACE_QUESTIONS[type]
  const setup = ctx.startTime ? `Can we set up at ${clock(minus(ctx.startTime, 2))}?` : 'How early can we set up?'
  const parking = ctx.guests ? `Is there parking for ${Math.max(5, Math.ceil(ctx.guests / 2))} cars?` : c
  return [a, setup, b, parking === c ? 'Is there parking nearby?' : parking]
}

const VENDOR_QUESTIONS: Record<VendorType, string[]> = {
  printing: ['Can you print our logo?', 'When do you need the final file?', 'Do you put the signs up?'],
  signage: ['Can you print our logo?', 'When do you need the final file?', 'Do you put the signs up?'],
  branding: ['Can you use our brand colours?', 'When do you need the final file?', 'Do you set it up on the day?'],
  decor: ['Can it match our colours?', 'How early do you set up?', 'Do you take it down after?'],
  flowers: ['Can it match our colours?', 'How early do you set up?', 'Do you take it down after?'],
  catering: ['Do you have vegetarian dishes?', 'Do you bring serving staff?', 'How early do you arrive?'],
  coffee: ['Do you bring dates and water?', 'How much room does the cart need?', 'How early do you arrive?'],
  av: ['Do you bring a technician?', 'What power do you need?', 'How early do you set up?'],
  lighting: ['Do you bring a technician?', 'What power do you need?', 'How early do you set up?'],
  'photo-video': ['When do we get the photos?', 'Can you cover the whole event?', 'Do you film short reels?'],
  furniture: ['Do you deliver and collect?', 'Do you set out the seating?', 'Do you have majlis sets?'],
  cleaning: ['Do you clean before and after?', 'How many staff come?', 'Do you bring supplies?'],
  security: ['Are your guards licensed?', 'Do you have women guards?', 'How early do they arrive?'],
  entertainment: ['How long is one session?', 'What do you need on site?', 'Do you do a children’s show?'],
}

// ---------- The sheet ----------

function AskSheet({ target, onClose }: { target: AskTarget | null; onClose: () => void }) {
  const navigate = useNavigate()
  const { state } = useJourney()
  // Keep the last target while the sheet slides away; start fresh when a new one opens.
  const [shown, setShown] = useState<AskTarget | null>(target)
  const [spaceId, setSpaceId] = useState<string | null>(null)
  const [ctx, setCtx] = useState<ThreadContext>({})
  const [text, setText] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  if (target && target !== shown) {
    setShown(target)
    const sid = target.kind === 'host' ? target.spaceId : (target.spaceId ?? state.draft?.spaceId ?? null)
    setSpaceId(sid)
    setCtx(planContext(state, sid))
    setText('')
    setPicked(null)
    setEditing(false)
  }
  const t = target ?? shown
  if (!t) return null

  const space = spaceId ? getSpace(spaceId) : undefined
  const owner = t.kind === 'host' && spaceId ? ownerOfSpace(spaceId) : undefined
  const vendor = t.kind === 'vendor' ? getVendor(t.vendorId) : undefined
  if (t.kind === 'host' && !owner) return null
  if (t.kind === 'vendor' && !vendor) return null

  const who = owner ? firstName(owner) : vendor!.name
  const vType = vendor?.types[0]
  const questions = owner && space ? hostQuestions(space.type, ctx) : vType ? VENDOR_QUESTIONS[vType] : []
  const pick = (q: string) => {
    setPicked(q)
    setText(q)
  }
  const pickSpace = (id: string) => {
    setSpaceId(id)
    setCtx(planContext(state, id))
    setPicked(null)
  }

  const send = () => {
    const to = owner
      ? { role: 'owner' as const, id: owner.id, name: owner.name }
      : { role: 'vendor' as const, id: vendor!.id, name: vendor!.name }
    const context: ThreadContext = t.kind === 'vendor'
      ? { ...ctx, spaceId: spaceId ?? undefined, vendorId: vendor!.id, serviceId: t.serviceId, serviceLabel: t.serviceLabel }
      : { ...ctx, spaceId: spaceId ?? undefined }
    const id = createEnquiry({ from: DEMO_VIEWERS.renter, to, context, text })
    navigate(`/chat/${id}`)
  }

  const replies = owner
    ? owner.responds.replace(/^Usually/, 'usually')
    : `usually replies within ${vendor!.replyHours} h`
  const occasion = ctx.occasion ?? null
  // Rule 3: the sender sees why, inline, before sending (not as an error).
  const hidden = maskContacts(text).masked

  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={`Ask ${who}`}
      detents={[0.92]}
      footer={
        <Button variant="primary" block haptic disabled={!text.trim()} onClick={send}>
          Send question
        </Button>
      }
    >
      <div className="pb-2">
        {vendor ? (
          <div className="flex items-center gap-3">
            <Avatar seed={vendor.id} gender="male" name={vendor.name} size={44} kind="initials" />
            <p className="min-w-0 text-[15px] leading-5 text-slate">
              <Emoji char={vType ? VENDOR_EMOJI[vType] : undefined} />
              {vType ? VENDOR_TYPE_LABEL[vType] : 'Vendor'} · {replies}
            </p>
          </div>
        ) : (
          <p className="text-[15px] leading-5 text-slate">{space?.name} · {replies}</p>
        )}

        {t.kind === 'host' && t.spaceIds && t.spaceIds.length > 1 && (
          <fieldset className="mt-4">
            <legend className="text-[14px] font-semibold text-slate">Which space?</legend>
            <div className="-mx-5 mt-2 flex gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain px-5 pb-1">
              {t.spaceIds.map((id) => {
                const s = getSpace(id)
                if (!s) return null
                const on = id === spaceId
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => pickSpace(id)}
                    className={`focus-ring pressable min-h-11 shrink-0 rounded-full border px-4 text-[15px] font-semibold ${on ? 'border-transparent bg-deep text-paper dark:bg-accent dark:text-deep' : 'border-line bg-white text-ink'}`}
                  >
                    <Emoji char={SPACE_EMOJI[s.type]} />
                    {s.name}
                  </button>
                )
              })}
            </div>
          </fieldset>
        )}

        <dl className="mt-4 grid grid-cols-2 overflow-hidden rounded-card border border-line bg-white">
          {vendor ? (
            <>
              <Cell label="Service">{t.kind === 'vendor' ? t.serviceLabel : ''}</Cell>
              <Cell label="Date" edge>
                {editing ? <DateInput value={ctx.date} onChange={(date) => setCtx({ ...ctx, date })} /> : ctx.date ? shortDate(ctx.date) : 'Date not chosen'}
              </Cell>
              <Cell label="Where" bottom>{space ? space.district : 'Place not chosen'}</Cell>
            </>
          ) : (
            <>
              <Cell label="Date">
                {editing ? <DateInput value={ctx.date} onChange={(date) => setCtx({ ...ctx, date })} /> : ctx.date ? shortDate(ctx.date) : 'Date not chosen'}
              </Cell>
              <Cell label="Hours" edge>
                {editing ? (
                  <span className="flex items-center gap-1">
                    <TimeInput label="Start" value={ctx.startTime} onChange={(startTime) => setCtx({ ...ctx, startTime })} />
                    <span aria-hidden="true">–</span>
                    <TimeInput label="End" value={ctx.endTime} onChange={(endTime) => setCtx({ ...ctx, endTime })} />
                  </span>
                ) : ctx.startTime && ctx.endTime ? `${clock(ctx.startTime)} – ${clock(ctx.endTime)}` : ctx.startTime ? `From ${clock(ctx.startTime)}` : 'Not chosen'}
              </Cell>
              <Cell label="Guests" bottom>
                {editing ? (
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    aria-label="Guests"
                    value={ctx.guests ?? ''}
                    onChange={(e) => setCtx({ ...ctx, guests: e.target.value ? Math.max(1, Number(e.target.value)) : null })}
                    className="focus-ring w-full rounded-[12px] border border-line bg-white px-2 py-1 text-[16px] text-ink"
                  />
                ) : ctx.guests ? <span className="tabular-nums">{ctx.guests}</span> : 'Not chosen'}
              </Cell>
            </>
          )}
          <Cell label="Event" edge bottom>
            {editing ? (
              <select
                aria-label="Event"
                value={occasion ?? ''}
                onChange={(e) => setCtx({ ...ctx, occasion: (e.target.value || null) as OccasionId | null })}
                className="focus-ring w-full rounded-[12px] border border-line bg-white px-2 py-1 text-[16px] text-ink"
              >
                <option value="">Not chosen</option>
                {OCCASION_IDS.map((id) => <option key={id} value={id}>{OCCASIONS[id].label}</option>)}
              </select>
            ) : occasion ? (
              <>
                <Emoji char={emojiFor('event', occasion)} />
                {OCCASIONS[occasion].label}
              </>
            ) : 'Not chosen'}
          </Cell>
        </dl>
        <p className="mt-2 text-[15px] leading-5 text-slate">
          {editing ? 'Edit what you know. ' : 'From your plan. '}
          <button type="button" onClick={() => setEditing(!editing)} className="focus-ring rounded font-semibold text-accent">
            {editing ? 'Done' : 'Change'}
          </button>
          {` · ${who} sees these with your question.`}
        </p>

        {questions.length > 0 && (
          <fieldset className="mt-5">
            <legend className="text-[15px] font-semibold text-slate">Quick questions</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {questions.map((q) => {
                const on = picked === q
                return (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={on}
                    onClick={() => pick(q)}
                    className={`focus-ring pressable min-h-11 rounded-full border px-4 text-left text-[16px] font-semibold ${on ? 'border-transparent bg-deep text-paper dark:bg-accent dark:text-deep' : 'border-line bg-white text-ink'}`}
                  >
                    {q}
                  </button>
                )
              })}
            </div>
          </fieldset>
        )}

        <label className="mt-4 block">
          <span className="sr-only">Your question to {who}</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={600}
            placeholder={`Write to ${who}…`}
            className="focus-ring block w-full resize-none rounded-[12px] border border-line bg-white px-4 py-3 text-[17px] leading-6 text-ink placeholder:text-slate"
          />
        </label>

        {hidden > 0 && (
          <p className="mt-2 text-[15px] leading-5 text-ink" role="status">
            {hidden === 1 ? 'One contact detail' : `${hidden} contact details`} will show as hidden until {vendor ? 'the service is booked' : 'you book'}.
          </p>
        )}

        <p className="mt-3 flex gap-2 text-[15px] leading-5 text-slate">
          <Icon name="lock" size={20} className="mt-px shrink-0" />
          <span>
            {vendor
              ? 'Asking is free and adds nothing to your bill. Contact details stay hidden until the service is booked.'
              : 'Phone numbers, emails and links stay hidden until you book. Keep payment in Masa7a so you are covered.'}
          </span>
        </p>
      </div>
    </Sheet>
  )
}

/** The plan's values for this space: the booking draft when it is for this space, else the brief. */
function planContext(state: ReturnType<typeof useJourney>['state'], spaceId: string | null): ThreadContext {
  const d = state.draft && state.draft.spaceId === spaceId ? state.draft : null
  const b = state.brief
  if (d) {
    const endTime = d.startTime && d.unit === 'hour' ? endTimeOf(d.startTime, d.quantity) : undefined
    return {
      date: d.date ?? b?.date ?? undefined,
      startTime: d.startTime ?? undefined,
      endTime,
      guests: d.guests ?? b?.guests ?? null,
      occasion: d.occasion ?? occasionForEvent(b?.eventType),
    }
  }
  return {
    date: b?.date ?? undefined,
    guests: b?.guests ?? null,
    occasion: occasionForEvent(b?.eventType),
  }
}

function Cell({ label, children, edge = false, bottom = false }: { label: string; children: ReactNode; edge?: boolean; bottom?: boolean }) {
  return (
    <div className={`min-w-0 px-3 py-2.5 ${edge ? 'border-l border-line' : ''} ${bottom ? 'border-t border-line' : ''}`}>
      <dt className="label">{label}</dt>
      <dd className="mt-0.5 line-clamp-2 break-words text-[17px] font-semibold leading-6 text-ink">{children}</dd>
    </div>
  )
}

function DateInput({ value, onChange }: { value: string | undefined; onChange: (v: string | undefined) => void }) {
  return (
    <input
      type="date"
      aria-label="Date"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || undefined)}
      className="focus-ring w-full rounded-[12px] border border-line bg-white px-2 py-1 text-[16px] text-ink"
    />
  )
}

function TimeInput({ label, value, onChange }: { label: string; value: string | undefined; onChange: (v: string | undefined) => void }) {
  return (
    <input
      type="time"
      step={1800}
      aria-label={label}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || undefined)}
      className="focus-ring w-full min-w-0 rounded-[12px] border border-line bg-white px-1 py-1 text-[15px] text-ink"
    />
  )
}
