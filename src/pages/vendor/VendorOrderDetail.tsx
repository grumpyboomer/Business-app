import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { canMessageHost, orderThreads, postVisitApproved, VENDOR_DAY_REPLIES, type ThreadEntryState } from '../../components/chat/entryPoints'
import { BottomBar, Group, OwnerPage, chipClass } from '../../components/owner/OwnerUi'
import { dayLong, dayShort, todayIso } from '../../components/owner/HostUi'
import { usePageChrome } from '../../components/shell/PageChrome'
import { useBanner } from '../../components/shell/Banner'
import Sheet from '../../components/shell/Sheet'
import Button from '../../components/ui/Button'
import Emoji from '../../components/ui/Emoji'
import { Fact, OrderPill, OrderTimeline, StepTracker, useNow, useVendorOrders } from '../../components/vendor/VendorUi'
import { getSpace } from '../../data/spaces'
import { effectiveRules } from '../../data/spaceRules'
import { DEMO_VENDOR_ID, getVendor, vendorName } from '../../data/vendors'
import { ownerOfSpace } from '../../data/owners'
import { HOST_SPACE_ID } from '../../data/ownerDemo'
import { fromMinutes, toMinutes } from '../../lib/checkout'
import { ACCESS_EMOJI, STATUS_EMOJI } from '../../lib/emoji'
import { DEMO_ACCOUNTS } from '../../lib/journey'
import { formatSAR, withMargin } from '../../lib/pricing'
import {
  CANT_MAKE_TIME,
  SAMPLE_SETUP_PHOTO,
  canAct,
  hasQuoteLines,
  hasTracker,
  nextStep,
  occasionLabel,
  orderVendorTotal,
  payoutDate,
  payoutState,
  type VendorAction,
  type VendorOrder,
} from '../../lib/vendorOrders'

/**
 * One vendor order (spec 04 §4.3).
 *   Vendor (/vendor/orders/:id): accept or decline, send a price, take or refuse a suggested time,
 *     then, on the event date only, On my way → Set-up done (photo) → Packed down.
 *   Owner (/owner/requests/vendor/:id): approve the visit, suggest another arrival, or decline.
 * Every action can be undone once from the bar under the tracker.
 */

const SIGNAGE: Record<string, string> = {
  'freestanding-only': 'Free-standing signs only',
  'removable-tape-ok': 'Removable tape is fine',
  'fixings-ok': 'Wall fixings allowed',
}

const OTHER = 'Other…'
const VENDOR_REASONS = ['Not free that day', 'Too far', 'Can’t make it in time', OTHER]
const TIME_REASONS = [CANT_MAKE_TIME, OTHER]
const OWNER_REASONS = ['Another event that day', 'Too early for the building', 'Not allowed at this space', OTHER]
const MAX_PRICE = 99_999

const DONE_COPY: Partial<Record<VendorAction, string>> = {
  accept: 'Order accepted',
  decline: 'Order declined',
  'decline-time': 'Order declined',
  'send-price': 'Price sent to the renter',
  'accept-time': 'New time accepted',
  'on-my-way': 'You’re on the way',
  'set-up-done': 'Set-up photo sent',
  'packed-down': 'Packed down',
  'approve-access': 'Visit approved',
  'suggest-time': 'New time sent to the vendor',
  'decline-access': 'Visit declined',
}


type Mode = null | 'decline' | 'cant-make' | 'suggest'

/** A made-up, masked phone number that stays the same for one person. */
function maskedNumber(seed: string): string {
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 100
  return `+966 5• ••• ••${String(h).padStart(2, '0')}`
}

/** Shrinks a picked photo so it fits in session storage (about 100 KB). */
async function shrinkPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = reject
      i.src = url
    })
    const scale = Math.min(1, 960 / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.72)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export default function VendorOrderDetail({ viewer }: { viewer: 'vendor' | 'owner' }) {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const banner = useBanner()
  const now = useNow()
  const today = todayIso(now)
  const { state, dispatch, all, act, undo } = useVendorOrders()
  const order = all.find((o) => o.id === id)
  usePageChrome({ title: order ? (viewer === 'owner' ? 'Vendor visit' : 'Order') : 'Order', tabBar: false, footer: false })
  const [price, setPrice] = useState('')
  const [quoteNote, setQuoteNote] = useState('')
  const [mode, setMode] = useState<Mode>(null)
  const [reason, setReason] = useState<string | null>(null)
  const [other, setOther] = useState('')
  const [last, setLast] = useState<VendorAction | null>(null)
  const [photoOpen, setPhotoOpen] = useState(false)
  const [callOpen, setCallOpen] = useState(false)

  // The vendor sees only its own orders; the owner only visits to its space.
  const allowed = !!order && (viewer === 'vendor' ? order.vendorId === DEMO_VENDOR_ID : order.spaceId === HOST_SPACE_ID)
  const back = viewer === 'owner' ? '/owner/requests' : '/vendor/orders'
  const gone = useRef(false)
  useEffect(() => {
    if (allowed || gone.current) return
    gone.current = true
    banner.show({ title: 'That order isn’t available any more', icon: 'bell' })
    navigate(back, { replace: true })
  }, [allowed, back, banner, navigate])
  if (!order || !allowed) return null

  const space = getSpace(order.spaceId)
  const rules = effectiveRules(order.spaceId, state.vendor.ruleEdits[order.spaceId])
  const eventDay = order.date === today
  const hostName = order.spaceId === HOST_SPACE_ID ? DEMO_ACCOUNTS.owner.name : (ownerOfSpace(order.spaceId)?.name ?? 'The host')
  const amount = orderVendorTotal(order)
  const vendor = getVendor(DEMO_VENDOR_ID)!

  const startMode = (m: Mode) => {
    setMode(m)
    setReason(null)
    setOther('')
  }

  const run = (a: VendorAction, extra: Parameters<typeof act>[3] = {}) => {
    act(order.id, a, viewer, extra)
    // The owner's approval also lands in the owner ↔ vendor chat (PM-HANDOFF §2.4).
    if (a === 'approve-access') postVisitApproved({ ...order, ownerAccess: 'approved' }, state.vendor.orders)
    setLast(a)
    setMode(null)
    const title = a === 'packed-down' ? `Packed down · payout ${dayShort(payoutDate(today))}` : (DONE_COPY[a] ?? 'Done')
    banner.show({
      title,
      body: `${occasionLabel(order)} · ${space?.name ?? ''}`,
      icon: a.startsWith('decline') ? 'bell' : 'check',
      action: {
        label: 'Undo',
        onPress: () => {
          undo(order.id)
          setLast(null)
        },
      },
    })
  }

  // Messages open the vendor's own threads (CH-G): the host once the order is accepted, and the renter.
  const message = (to: 'host' | 'renter') => {
    const ids = orderThreads(order, state.vendor.orders)
    const id = to === 'host' ? ids.host : ids.renter
    if (!id) return
    const entry: ThreadEntryState = to === 'host' ? { quickReplies: VENDOR_DAY_REPLIES } : {}
    navigate(`/vendor/chat/${id}`, { state: entry })
  }

  const switchTo = (role: 'owner' | 'vendor') => {
    dispatch({ type: 'setAccount', account: DEMO_ACCOUNTS[role] })
    navigate(role === 'owner' ? `/owner/requests/vendor/${order.id}` : `/vendor/orders/${order.id}`, { replace: true })
  }

  const gettingIn = (
    <Group title="Getting in" footer={eventDay ? 'Calls go through Masa7a, so nobody sees your number.' : 'Directions and calls show here on the event day.'}>
      <Fact label={<><Emoji char={ACCESS_EMOJI.entrance} />Entrance</>}>{rules.access.entranceNotes}</Fact>
      <Fact label={<><Emoji char={ACCESS_EMOJI['loading-bay']} />Loading bay</>}>{rules.access.loadingBay ? 'Yes' : 'No'}</Fact>
      <Fact label={<><Emoji char={ACCESS_EMOJI['van-parking']} />Van parking</>}>
        {rules.access.vanParking ? `${rules.access.vanParking} ${rules.access.vanParking === 1 ? 'spot' : 'spots'}` : 'None'}
      </Fact>
      <Fact label={<><Emoji char={ACCESS_EMOJI.signs} />Signs</>}>{SIGNAGE[rules.access.signage]}</Fact>
      {rules.access.powerNotes && <Fact label={<><Emoji char={ACCESS_EMOJI.power} />Power</>}>{rules.access.powerNotes}</Fact>}
      {eventDay && space && (
        <>
          <a
            href={`https://maps.apple.com/?daddr=${space.geo.lat},${space.geo.lng}&q=${encodeURIComponent(space.name)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring flex min-h-12 items-center px-4 py-3 text-[17px] font-semibold text-accent"
          >
            <Emoji char={ACCESS_EMOJI.directions} />
            Directions
          </a>
          {viewer === 'vendor' && <ContactRow emoji={ACCESS_EMOJI.call} onClick={() => setCallOpen(true)}>Call the host</ContactRow>}
        </>
      )}
      {viewer === 'vendor' && (
        <>
          {canMessageHost(order) && <ContactRow emoji={ACCESS_EMOJI.message} onClick={() => message('host')}>Message the host</ContactRow>}
          <ContactRow emoji={ACCESS_EMOJI.message} onClick={() => message('renter')}>Message the renter</ContactRow>
        </>
      )}
    </Group>
  )

  return (
    <section>
      <OwnerPage>
        <header className="px-5 pt-3">
          <p className="text-[15px] text-slate">{viewer === 'vendor' ? space?.name : vendorName(order.vendorId)}</p>
          <h1 className="font-display text-[28px] font-bold leading-8 text-ink">{occasionLabel(order)}</h1>
          <p className="mt-1 text-[17px] text-ink">
            {dayLong(order.date)}
            {order.guests ? ` · ${order.guests} guests` : ''}
          </p>
          <div className="mt-2 flex">
            <OrderPill order={order} viewer={viewer} />
          </div>
        </header>

        {hasTracker(order) && (
          <div className="card mx-4 mt-4 px-3 py-4">
            <StepTracker order={order} />
          </div>
        )}

        {last && order.undo && (
          // Undo also rides on the banner for 8 s; this bar keeps it reachable after the banner hides.
          <div className="mx-4 mt-4 flex min-h-12 items-center justify-between gap-3 rounded-card bg-mint-tint px-4" role="status">
            <span className="text-[15px] font-semibold text-ink">{DONE_COPY[last] ?? 'Done'}</span>
            <button
              type="button"
              className="focus-ring min-h-11 px-2 text-[15px] font-semibold text-accent"
              onClick={() => {
                undo(order.id)
                setLast(null)
              }}
            >
              Undo
            </button>
          </div>
        )}

        {viewer === 'vendor' && order.status === 'accepted' && order.ownerAccess === 'pending' && order.spaceId === HOST_SPACE_ID && (
          <button type="button" onClick={() => switchTo('owner')} className="focus-ring mx-5 mt-3 flex min-h-11 items-center text-[15px] font-semibold text-accent">
            Demo: see it as the host →
          </button>
        )}
        {viewer === 'owner' && order.vendorId === DEMO_VENDOR_ID && order.ownerAccess !== 'pending' && (
          <button type="button" onClick={() => switchTo('vendor')} className="focus-ring mx-5 mt-3 flex min-h-11 items-center text-[15px] font-semibold text-accent">
            Demo: back to the vendor →
          </button>
        )}

        {eventDay && gettingIn}

        <Group
          title={viewer === 'owner' ? 'What they bring' : 'What’s ordered'}
          footer={viewer === 'owner' ? 'Prices stay between the renter and the vendor.' : hasQuoteLines(order) ? 'Some lines are priced by you. The renter accepts the price before paying.' : 'Your price. Masa7a pays you one working day after the event.'}
        >
          {order.lines.map((l, i) =>
            viewer === 'owner' ? (
              <p key={i} className="min-h-11 px-4 py-3 text-[15px] text-ink">
                {l.label}
              </p>
            ) : (
              <Fact key={i} label={l.label}>
                {l.vendorCost === null ? 'To be priced' : formatSAR(l.vendorCost)}
              </Fact>
            ),
          )}
          {viewer === 'vendor' && amount > 0 && <Fact label="Total">{formatSAR(amount)}</Fact>}
          {order.quoteNote && <Fact label="What’s included">{order.quoteNote}</Fact>}
        </Group>

        {order.brief.length > 0 && (
          <Group title="The renter’s brief">
            {order.brief.map((b) => (
              <Fact key={b.label} label={b.label}>
                {b.value}
              </Fact>
            ))}
          </Group>
        )}

        <Group
          title="Event day"
          footer={
            order.ownerAccess === 'approved'
              ? 'The host approved these times.'
              : order.ownerAccess === 'changed'
                ? `The host suggested arriving at ${order.suggestedArrive}.${order.ownerNote ? ` “${order.ownerNote}”` : ''}`
                : 'The host approves vendor arrival times.'
          }
        >
          <div className="px-4 py-2">
            <OrderTimeline order={order} />
          </div>
        </Group>

        {!eventDay && gettingIn}

        {order.proofPhoto && (
          <Group title="Set-up photo">
            <img src={order.proofPhoto} alt={`Set-up at ${space?.name ?? 'the space'}`} className="aspect-[16/9] w-full object-cover" />
          </Group>
        )}

        {order.declineReason && order.status === 'declined' && <p className="mx-5 mt-4 text-[15px] text-slate">Reason: {order.declineReason}</p>}

        <Actions
          order={order}
          viewer={viewer}
          today={today}
          run={run}
          mode={mode}
          startMode={startMode}
          reason={reason}
          setReason={setReason}
          other={other}
          setOther={setOther}
          price={price}
          setPrice={setPrice}
          quoteNote={quoteNote}
          setQuoteNote={setQuoteNote}
          openPhoto={() => setPhotoOpen(true)}
          payoutLine={(() => {
            const p = payoutState(order, today)
            return p.on ? `${p.kind === 'paid' ? 'Paid' : 'Payout'} ${dayShort(p.on)} to ${vendor.payout.bank} ••${vendor.payout.ibanLast4}.` : ''
          })()}
        />
      </OwnerPage>

      <SetupPhotoSheet open={photoOpen} onClose={() => setPhotoOpen(false)} onSend={(photo) => {
        setPhotoOpen(false)
        run('set-up-done', { photo })
      }} />

      <Sheet open={callOpen} onClose={() => setCallOpen(false)} title="Call the host">
        <div className="pb-4">
          <div className="-mx-4 divide-y divide-line">
            <Fact label={<><Emoji char={ACCESS_EMOJI.call} />{hostName}</>}>{maskedNumber(hostName)}</Fact>
          </div>
          <p className="mt-4 text-[15px] leading-5 text-slate">Calls open in the full app. Masa7a keeps both numbers private.</p>
        </div>
      </Sheet>
    </section>
  )
}

function ContactRow({ emoji, onClick, children }: { emoji: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="focus-ring flex min-h-12 w-full items-center px-4 py-3 text-left text-[17px] font-semibold text-ink active:bg-ink/5">
      <Emoji char={emoji} />
      {children}
    </button>
  )
}

/** Set-up done: take or pick a photo, preview it, then send. Nothing picked sends the space's concept image. */
function SetupPhotoSheet({ open, onClose, onSend }: { open: boolean; onClose: () => void; onSend: (photo: string) => void }) {
  const [photo, setPhoto] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!open) setPhoto(null)
  }, [open])
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Set-up photo"
      footer={
        <Button variant="primary" block haptic disabled={busy} onClick={() => onSend(photo ?? SAMPLE_SETUP_PHOTO)}>
          Send photo
        </Button>
      }
    >
      <div className="pb-3">
        {photo ? (
          <img src={photo} alt="Your set-up photo" className="aspect-[4/3] w-full rounded-card object-cover" />
        ) : (
          <div className="grid aspect-[4/3] w-full place-items-center rounded-card border border-dashed border-line text-center text-[15px] text-slate">
            <span>
              <Emoji char={STATUS_EMOJI['in-progress']} size="hero" className="!me-0 block" />
              <span className="mt-2 block">A photo of the finished set-up</span>
            </span>
          </div>
        )}
        <label className="focus-ring pressable btn-secondary mt-3 flex h-[52px] w-full cursor-pointer items-center justify-center">
          {photo ? 'Take another' : 'Take or choose a photo'}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              setBusy(true)
              try {
                setPhoto(await shrinkPhoto(f))
              } catch {
                setPhoto(null)
              } finally {
                setBusy(false)
              }
            }}
          />
        </label>
        <p className="mt-2 text-[13px] leading-[18px] text-slate">The renter and the host see it at once. With no photo, Masa7a’s concept image of the set-up is sent.</p>
      </div>
    </Sheet>
  )
}

function Actions(p: {
  order: VendorOrder
  viewer: 'vendor' | 'owner'
  today: string
  run: (a: VendorAction, extra?: { price?: number; arrive?: string; photo?: string; reason?: string; note?: string }) => void
  mode: Mode
  startMode: (m: Mode) => void
  reason: string | null
  setReason: (r: string | null) => void
  other: string
  setOther: (s: string) => void
  price: string
  setPrice: (s: string) => void
  quoteNote: string
  setQuoteNote: (s: string) => void
  openPhoto: () => void
  payoutLine: string
}) {
  const { order, viewer, run } = p

  // Two-step decline: pick a reason (Other… opens a text field), then a red confirm button.
  if (p.mode === 'decline' || p.mode === 'cant-make') {
    const action: VendorAction = viewer === 'owner' ? 'decline-access' : p.mode === 'cant-make' ? 'decline-time' : 'decline'
    const reasons = viewer === 'owner' ? OWNER_REASONS : p.mode === 'cant-make' ? TIME_REASONS : VENDOR_REASONS
    const final = p.reason === OTHER ? p.other.trim() : p.reason
    return (
      <BottomBar note={viewer === 'owner' ? 'The vendor and the renter are told at once.' : 'The renter is told at once and can pick another vendor.'}>
        <p className="mb-2 text-[15px] font-semibold text-ink" id="decline-q">
          {p.mode === 'cant-make' ? `Why can’t you make ${order.suggestedArrive}?` : 'Why are you declining?'}
        </p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby="decline-q">
          {reasons.map((r) => (
            <button key={r} type="button" role="radio" aria-checked={p.reason === r} className={chipClass(p.reason === r)} onClick={() => p.setReason(r)}>
              {r}
            </button>
          ))}
        </div>
        {p.reason === OTHER && (
          <input
            autoFocus
            maxLength={120}
            value={p.other}
            onChange={(e) => p.setOther(e.target.value)}
            placeholder="Tell the renter why"
            aria-label="Reason"
            className="focus-ring mt-3 block h-[52px] w-full rounded-chip border border-line bg-white px-4 text-[17px] text-ink"
          />
        )}
        <Button variant="danger" block className="mt-3" disabled={!final} onClick={() => final && run(action, { reason: final })}>
          {viewer === 'owner' ? 'Decline visit' : 'Decline order'}
        </Button>
        <Button block variant="ghost" className="mt-2" onClick={() => p.startMode(null)}>
          Keep it
        </Button>
      </BottomBar>
    )
  }

  if (p.mode === 'suggest') {
    const arrive = order.timeline.vendorArrive
    const suggestions = [-30, 30, 60].map((d) => fromMinutes(Math.max(0, toMinutes(arrive) + d)))
    return (
      <BottomBar note="The vendor accepts the new time before the visit is scheduled.">
        <p className="mb-2 text-[15px] font-semibold text-ink">Suggest another arrival</p>
        <div className="flex flex-wrap gap-2">
          {suggestions.map((t) => (
            <button key={t} type="button" className={chipClass(false)} onClick={() => run('suggest-time', { arrive: t })}>
              {t}
            </button>
          ))}
        </div>
        <Button block className="mt-3" onClick={() => p.startMode(null)}>
          Cancel
        </Button>
      </BottomBar>
    )
  }

  if (viewer === 'owner') {
    if (!canAct(order, 'approve-access', 'owner')) return null
    return (
      <BottomBar>
        <Button variant="primary" block haptic onClick={() => run('approve-access')}>
          Approve visit
        </Button>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button block onClick={() => p.startMode('suggest')}>
            Suggest a time
          </Button>
          <Button block variant="ghost" onClick={() => p.startMode('decline')}>
            Decline
          </Button>
        </div>
      </BottomBar>
    )
  }

  const step = nextStep(order, 'vendor', p.today)

  if (step.action === 'send-price') {
    const n = Number(p.price)
    const tooBig = n > MAX_PRICE
    return (
      <BottomBar note={step.note}>
        <label className="mb-1.5 block text-[15px] font-semibold text-ink" htmlFor="vendor-price">
          Your price (SAR)
        </label>
        <input
          id="vendor-price"
          inputMode="numeric"
          value={p.price}
          onChange={(e) => p.setPrice(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
          placeholder="e.g. 1500"
          aria-describedby="renter-pays"
          className="focus-ring block h-[52px] w-full rounded-chip border border-line bg-white px-4 text-[17px] tabular-nums text-ink"
        />
        <p id="renter-pays" className={`mt-1.5 text-[15px] tabular-nums ${tooBig ? 'font-semibold text-danger' : 'text-slate'}`} aria-live="polite">
          {tooBig ? 'Check the amount' : n > 0 ? `Renter pays ${formatSAR(withMargin(n))} (incl. Masa7a 20%)` : 'The renter sees your price plus Masa7a’s 20%.'}
        </p>
        <input
          value={p.quoteNote}
          onChange={(e) => p.setQuoteNote(e.target.value)}
          maxLength={200}
          placeholder="What’s included (optional)"
          aria-label="What’s included (optional)"
          className="focus-ring mt-2 block h-12 w-full rounded-chip border border-line bg-white px-4 text-[15px] text-ink"
        />
        <Button variant="primary" block className="mt-3" disabled={!(n > 0) || tooBig} onClick={() => run('send-price', { price: n, note: p.quoteNote })}>
          Send price
        </Button>
        <Button block variant="ghost" className="mt-2" onClick={() => p.startMode('decline')}>
          Decline
        </Button>
      </BottomBar>
    )
  }

  if (step.action && !step.enabled) {
    return (
      <BottomBar note={step.note}>
        <Button block disabled aria-disabled="true" className="!opacity-100 text-slate">
          {step.reason === 'before-event' && <Emoji char={STATUS_EMOJI.upcoming} />}
          {step.label}
        </Button>
      </BottomBar>
    )
  }

  if (step.action) {
    const primary = () => (step.action === 'set-up-done' ? p.openPhoto() : run(step.action!))
    return (
      <BottomBar note={step.note}>
        <Button variant="primary" block haptic onClick={primary}>
          {step.label}
        </Button>
        {step.secondary && (
          <Button block variant="ghost" className="mt-2" onClick={() => p.startMode(step.secondary!.action === 'decline-time' ? 'cant-make' : 'decline')}>
            {step.secondary.label}
          </Button>
        )}
      </BottomBar>
    )
  }

  const note = order.status === 'completed' || order.status === 'paid-out' ? p.payoutLine || step.note : order.status === 'declined' ? '' : step.note
  return note ? <p className="mx-5 mb-8 mt-6 text-center text-[15px] leading-5 text-slate">{note}</p> : <div className="h-8" />
}
