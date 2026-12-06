import '@ncdai/react-wheel-picker/style.css'
import NumberFlow from '@number-flow/react'
import { WheelPicker, WheelPickerWrapper, type WheelPickerOption } from '@ncdai/react-wheel-picker'
import { AnimatePresence, motion, type PanInfo } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import OwnerSteps from '../../components/OwnerSteps'
import ListingGate from '../../components/owner/ListingGate'
import { BottomBar, chipClass, Group, OwnerPage, Row } from '../../components/owner/OwnerUi'
import { DEFAULT_HOURS, OWNER_KEYS, useOwnerMemory, type BookableHours } from '../../components/owner/ownerStore'
import { usePageChrome } from '../../components/shell/PageChrome'
import { useReduceMotion } from '../../components/shell/ReduceMotion'
import Sheet from '../../components/shell/Sheet'
import Button from '../../components/ui/Button'
import IconButton from '../../components/ui/IconButton'
import Switch from '../../components/ui/Switch'
import { OWNER_MIN_HOURS, SPACE_TYPE_LABEL } from '../../config/business'
import { OWNER_CALENDAR_START } from '../../data/owner'
import { duration, ease } from '../../lib/motion'
import { useJourney } from '../../state/JourneyContext'

/**
 * Owner step 3 (iPhone): an iOS-style month calendar (swipe or ‹ › to change month, tap a day for
 * its sheet) and the hours renters can book, picked on two wheels. Weeks start on Sunday.
 * Booked days are read-only, and days before today are not tappable and left out of the
 * counts (WP-3). No overnight stays: bookings end by midnight. The same editor
 * (AvailabilityEditor) runs the calendar of a listed space (/owner/spaces/:id/availability).
 */

/** A booked day on the calendar. */
export interface BookedDay {
  /** First day of the booking, 'YYYY-MM-DD'. */
  date: string
  title: string
  subtitle: string
  /** '5 hours', '1 day' */
  length: string
  /** Opens the booking (e.g. the request screen). */
  open?: () => void
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const pad = (n: number) => String(n).padStart(2, '0')
const monthLabel = (y: number, m: number) => new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
const todayIso = () => {
  const t = new Date()
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`
}
const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3))

/** Half-hour steps from 06:00; "24:00" is midnight, the latest end (no overnight stays). */
const TIMES = Array.from({ length: 37 }, (_, k) => `${pad(6 + Math.floor(k / 2))}:${k % 2 ? '30' : '00'}`)
const FROM_OPTIONS: WheelPickerOption[] = TIMES.slice(0, -1).map((t) => ({ value: t, label: t }))
const TO_OPTIONS: WheelPickerOption[] = TIMES.slice(1).map((t) => ({ value: t, label: t === '24:00' ? '24:00 (midnight)' : t }))
/** iOS picker look: a soft grey band behind the chosen row, other rows in Slate. */
const WHEEL_CLASSES = { optionItem: 'text-slate tabular-nums', highlightWrapper: 'rounded-[10px] bg-cloud text-ink font-semibold tabular-nums' }
const PRESETS: [string, BookableHours][] = [
  ['Daytime', { from: '09:00', to: '17:00' }],
  ['Evenings', { from: '16:00', to: '24:00' }],
  ['All day', { from: '09:00', to: '23:00' }],
]

export default function Availability() {
  const { state, dispatch } = useJourney()
  const navigate = useNavigate()
  usePageChrome({ tabBar: false, footer: false })
  const listing = state.listing

  if (!listing) return <ListingGate step="availability" lead="Then choose which dates renters can book." />

  const name = listing.name || `Your ${SPACE_TYPE_LABEL[listing.type].toLowerCase()}`
  return (
    <AvailabilityEditor
      header={<OwnerSteps step={3} />}
      subtitle={`${name} · ${listing.district ? `${listing.district}, ` : ''}${listing.city}`}
      blocked={listing.blockedDates}
      onToggle={(date) => dispatch({ type: 'toggleBlocked', date })}
      booked={new Map()}
      hoursKey={OWNER_KEYS.hours}
      footer={
        <BottomBar note="You stay in control: renters only see your open dates and hours.">
          <Button variant="primary" block onClick={() => navigate('/owner/verify')}>
            Next: verify and go live
          </Button>
        </BottomBar>
      }
    />
  )
}

/** The month calendar, day sheets and bookable hours for one space. */
export function AvailabilityEditor({
  header,
  subtitle,
  blocked: blockedDates,
  onToggle,
  booked,
  hoursKey,
  footer,
}: {
  header?: ReactNode
  subtitle: string
  blocked: string[]
  onToggle: (date: string) => void
  /** Booked days by date (a multi-day booking appears on each of its days). */
  booked: Map<string, BookedDay>
  /** ownerStore key the bookable hours are kept under. */
  hoursKey: string
  footer?: ReactNode
}) {
  const reduced = useReduceMotion()
  const [[year, month], setYm] = useState<[number, number]>(() => {
    const [y, m] = OWNER_CALENDAR_START.split('-').map(Number)
    return [y, m]
  })
  const [dir, setDir] = useState(1)
  const [openDay, setOpenDay] = useState<string | null>(null)
  const [hoursOpen, setHoursOpen] = useState(false)
  const [hours, setHours] = useOwnerMemory<BookableHours>(hoursKey, DEFAULT_HOURS)
  const [draft, setDraft] = useState<BookableHours>(hours)

  const blocked = new Set(blockedDates)
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const lead = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  const days = Array.from({ length: daysInMonth }, (_, k) => `${year}-${pad(month)}-${pad(k + 1)}`)
  const today = todayIso()
  // Counts start today: a past day is neither open nor closed any more.
  const ahead = days.filter((d) => d >= today)
  const counts = {
    booked: ahead.filter((d) => booked.has(d)).length,
    closed: ahead.filter((d) => !booked.has(d) && blocked.has(d)).length,
  }
  const open = ahead.length - counts.booked - counts.closed
  const shift = (n: number) => {
    setDir(n)
    setYm(([y, m]) => (m + n < 1 ? [y - 1, 12] : m + n > 12 ? [y + 1, 1] : [y, m + n]))
  }
  const onSwipe = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -50 || info.velocity.x < -400) shift(1)
    else if (info.offset.x > 50 || info.velocity.x > 400) shift(-1)
  }
  const monthBookings = [...new Set(booked.values())].filter((b) => b.date.startsWith(`${year}-${pad(month)}`)).sort((a, b) => a.date.localeCompare(b.date))
  const dayBooking = openDay ? booked.get(openDay) : undefined
  const span = (toMinutes(draft.to) - toMinutes(draft.from)) / 60
  const draftOk = span >= OWNER_MIN_HOURS
  const sar = { maximumFractionDigits: 0 } as const

  return (
    <>
      <OwnerPage>
        {header}
        <p className="mt-3 px-4 text-[15px] leading-5 text-slate">{subtitle}</p>

        <section className="card mx-4 mt-4 overflow-hidden px-3 pb-3 pt-2" aria-label="Calendar">
          <div className="flex items-center justify-between">
            <h2 className="px-1 font-display text-[20px] font-bold text-ink" aria-live="polite">
              {monthLabel(year, month)}
            </h2>
            <div className="flex">
              <IconButton label="Previous month" onClick={() => shift(-1)}>
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m15 5-7 7 7 7" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </IconButton>
              <IconButton label="Next month" onClick={() => shift(1)}>
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </IconButton>
            </div>
          </div>
          <div className="mt-1 grid grid-cols-7 text-center" aria-hidden="true">
            {WEEKDAYS.map((w, k) => (
              <span key={k} className="py-1 text-[12px] font-semibold text-slate">
                {w}
              </span>
            ))}
          </div>
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.div
              key={`${year}-${month}`}
              className="grid grid-cols-7 gap-y-1"
              style={{ touchAction: 'pan-y' }}
              drag={reduced ? false : 'x'}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.25}
              onDragEnd={onSwipe}
              initial={reduced ? { opacity: 0 } : { opacity: 0, x: dir * 60 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, x: dir * -60 }}
              transition={{ duration: reduced ? duration.fast : duration.base, ease: ease.out }}
            >
              {Array.from({ length: lead }, (_, k) => (
                <span key={`lead-${k}`} aria-hidden="true" />
              ))}
              {days.map((d) => {
                const n = Number(d.slice(8))
                const b = booked.get(d)
                const closed = !b && blocked.has(d)
                const isToday = d === today
                const status = b ? `booked, ${b.title.toLowerCase()}` : closed ? 'closed' : 'open'
                if (d < today) {
                  // Past: plain text, read as "Past" by VoiceOver; a past booking keeps its dot.
                  return (
                    <span key={d} role="img" aria-disabled="true" aria-label={`${dayLabel(d)}: past${b ? `, ${status}` : ''}`} className="grid h-12 place-items-center">
                      <span className={`relative grid size-10 place-items-center rounded-full text-[17px] font-medium tabular-nums text-slate/60 ${b ? 'bg-ink/10' : ''}`}>
                        {n}
                        {b && <span className="absolute bottom-1 size-1 rounded-full bg-slate/60" aria-hidden="true" />}
                      </span>
                    </span>
                  )
                }
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setOpenDay(d)}
                    aria-label={`${dayLabel(d)}: ${status}`}
                    className="focus-ring group grid h-12 place-items-center rounded-full"
                  >
                    <span
                      className={`relative grid size-10 place-items-center rounded-full text-[17px] font-semibold tabular-nums transition-colors duration-200 group-active:scale-95 ${
                        b ? 'bg-ink text-cloud' : closed ? 'text-slate line-through decoration-2' : 'text-ink'
                      } ${isToday && !b ? 'ring-2 ring-accent' : ''}`}
                    >
                      {n}
                      {b && <span className="absolute bottom-1 size-1 rounded-full bg-mint" aria-hidden="true" />}
                    </span>
                  </button>
                )
              })}
            </motion.div>
          </AnimatePresence>
          <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[12px] text-slate">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-3 rounded-full border border-line bg-white" />
              Open
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="text-[13px] font-semibold line-through decoration-2">7</span>
              Closed by you
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-3 rounded-full bg-ink" />
              Booked
            </span>
          </div>
        </section>
        <p className="mt-2 px-5 text-[13px] leading-[18px] text-slate">Tap a day from today on to close or reopen it. Swipe the calendar to change month.</p>

        <section className="mx-4 mt-5 grid grid-cols-3 gap-3" aria-label={`${monthLabel(year, month)} in numbers`}>
          {(
            [
              ['Open', open],
              ['Closed', counts.closed],
              ['Booked', counts.booked],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="card p-3">
              <p className="label">{label}</p>
              <p className="font-display text-[28px] font-bold leading-9 text-ink tabular-nums">
                <NumberFlow value={value} format={sar} animated={!reduced} />
              </p>
            </div>
          ))}
        </section>

        <Group title="Hours renters can book" footer="Bookings end by midnight: no overnight stays at launch.">
          <Row
            title={`${hours.from} – ${hours.to}`}
            subtitle="Every open day"
            trailing="Change"
            onClick={() => {
              setDraft(hours)
              setHoursOpen(true)
            }}
          />
        </Group>

        {monthBookings.length > 0 && (
          <Group title="Bookings this month">
            {monthBookings.map((b) => (
              <Row
                key={b.date}
                title={b.title}
                subtitle={b.subtitle}
                trailing={
                  <span className="tabular-nums">
                    {new Date(`${b.date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}
                    <span className="block text-[13px]">{b.length}</span>
                  </span>
                }
                onClick={() => setOpenDay(b.date)}
              />
            ))}
          </Group>
        )}
      </OwnerPage>

      {footer}

      <Sheet open={openDay !== null} onClose={() => setOpenDay(null)} title={openDay ? dayLabel(openDay) : 'Day'}>
        {openDay && dayBooking ? (
          <div className="pb-2">
            <span className="badge-vetted">Booked</span>
            <p className="mt-3 font-display text-[22px] font-bold leading-7 text-ink">{dayBooking.title}</p>
            <p className="mt-1 text-slate">
              {dayBooking.subtitle} · {dayBooking.length}
            </p>
            <p className="mt-4 text-[13px] leading-[18px] text-slate">A booked day can’t be closed. To change it, message the guest through Masa7a.</p>
            {dayBooking.open && (
              <Button variant="secondary" block className="mt-4" onClick={() => { setOpenDay(null); dayBooking.open?.() }}>
                Open booking
              </Button>
            )}
          </div>
        ) : openDay ? (
          <div className="pb-2">
            <Switch
              checked={!blocked.has(openDay)}
              onChange={() => onToggle(openDay)}
              description={blocked.has(openDay) ? 'Closed: renters can’t pick this day.' : `Open ${hours.from} – ${hours.to}.`}
            >
              Open for bookings
            </Switch>
            <p className="mt-4 text-[13px] leading-[18px] text-slate">Guests can only request open days.</p>
          </div>
        ) : null}
      </Sheet>

      <Sheet
        open={hoursOpen}
        onClose={() => setHoursOpen(false)}
        title="Hours renters can book"
        footer={
          <Button
            variant="primary"
            block
            disabled={!draftOk}
            onClick={() => {
              setHours(draft)
              setHoursOpen(false)
            }}
          >
            Save · {draft.from} – {draft.to}
          </Button>
        }
      >
        <div role="group" aria-label="Quick choices" className="flex flex-wrap gap-2">
          {PRESETS.map(([label, h]) => (
            <button key={label} type="button" aria-pressed={draft.from === h.from && draft.to === h.to} onClick={() => setDraft(h)} className={chipClass(draft.from === h.from && draft.to === h.to)}>
              {label}
            </button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <p className="label mb-1 text-center">From</p>
            <WheelPickerWrapper>
              <WheelPicker options={FROM_OPTIONS} value={draft.from} onValueChange={(from) => setDraft((d) => ({ ...d, from }))} visibleCount={12} optionItemHeight={36} classNames={WHEEL_CLASSES} />
            </WheelPickerWrapper>
          </div>
          <div>
            <p className="label mb-1 text-center">To</p>
            <WheelPickerWrapper>
              <WheelPicker options={TO_OPTIONS} value={draft.to} onValueChange={(to) => setDraft((d) => ({ ...d, to }))} visibleCount={12} optionItemHeight={36} classNames={WHEEL_CLASSES} />
            </WheelPickerWrapper>
          </div>
        </div>
        <p className={`mt-3 text-center text-[15px] font-semibold ${draftOk ? 'text-ink' : 'text-slate'}`} role="status">
          {draftOk ? `${span} hours a day` : `Make it at least ${OWNER_MIN_HOURS} hours (the minimum booking).`}
        </p>
      </Sheet>
    </>
  )
}
