import { describe, expect, it } from 'vitest'
import { getSpace } from '../data/spaces'
import {
  EMPTY_BRIEF,
  EXAMPLE_BOOKING,
  bookingCatalogue,
  INITIAL_JOURNEY,
  STORAGE_KEY,
  confirmedBreakdown,
  journeyReducer,
  loadJourney,
  makeReference,
  sanitizeJourney,
  saveJourney,
  type EventBrief,
  type JourneyAction,
  type JourneyState,
  type StorageLike,
} from './journey'
import { priceBooking } from './pricing'
import { demoVendorOrders, localToday, todayJobArrival } from '../data/vendorDemo'
import { payoutState, vendorSegment } from './vendorOrders'

const brief: EventBrief = {
  ...EMPTY_BRIEF,
  eventType: 'pop-up',
  guests: 80,
  city: 'Al Khobar',
  date: '2026-12-03',
  budgetSAR: 4000,
  freeText: 'Product launch for 80 guests in Khobar',
}

const run = (...actions: JourneyAction[]) => actions.reduce(journeyReducer, INITIAL_JOURNEY)
const confirm: JourneyAction = { type: 'confirm', reference: 'MS7-1234', confirmedAt: '2026-11-28T18:00:00.000Z' }

/** In-memory sessionStorage stand-in. */
function memoryStorage(seed: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...seed }
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => void (data[k] = v),
    removeItem: (k) => void delete data[k],
  }
}

describe('journeyReducer', () => {
  it('starts empty and stores the brief', () => {
    expect(INITIAL_JOURNEY).toMatchObject({ brief: null, draft: null, confirmed: null, listing: null, shortlist: [], ownerLive: false })
    expect(INITIAL_JOURNEY.bookings).toEqual([EXAMPLE_BOOKING])
    expect(INITIAL_JOURNEY.demo).toEqual({ autopilot: false, reduceMotion: false })
    expect(run({ type: 'setBrief', brief }).brief).toEqual(brief)
  })

  it('replaces the brief when it is edited', () => {
    const edited = { ...brief, guests: 40 }
    expect(run({ type: 'setBrief', brief }, { type: 'setBrief', brief: edited }).brief?.guests).toBe(40)
  })

  it('selecting a space starts a draft at its minimum hours and the brief date', () => {
    const s = run({ type: 'setBrief', brief }, { type: 'selectSpace', spaceId: 'rakah-warehouse' })
    expect(s.draft).toEqual({
      spaceId: 'rakah-warehouse',
      unit: 'hour',
      quantity: 5,
      date: '2026-12-03',
      startTime: null,
      occasion: 'pop-up',
      answers: {},
      choices: {},
      items: [],
      guestsArrive: null,
      guestsLeave: null,
      track: 'personal',
      isPublic: null,
      isTicketed: null,
      guests: 80,
      pdplConsent: false,
      nafathVerified: false,
      company: null,
      paymentMethod: 'mada',
      signatoryName: '',
      signatoryTitle: '',
      waiverSignedAt: null,
    })
  })

  it('defaults track to professional when the brief has over 150 guests', () => {
    const s = run(
      { type: 'setBrief', brief: { ...brief, guests: 200 } },
      { type: 'selectSpace', spaceId: 'dammam-industrial-loft' },
    )
    expect(s.draft?.track).toBe('professional')
    expect(s.draft?.guests).toBe(200)
  })

  it('uses the brief hours when they meet the minimum, and ignores them when they do not', () => {
    const longer = run({ type: 'setBrief', brief: { ...brief, hours: 7 } }, { type: 'selectSpace', spaceId: 'rakah-warehouse' })
    expect(longer.draft?.quantity).toBe(7)
    const shorter = run({ type: 'setBrief', brief: { ...brief, hours: 2 } }, { type: 'selectSpace', spaceId: 'rakah-warehouse' })
    expect(shorter.draft?.quantity).toBe(5)
  })

  it('works without a brief', () => {
    expect(run({ type: 'selectSpace', spaceId: 'dammam-industrial-loft' }).draft).toMatchObject({ quantity: 5, date: null })
  })

  it('ignores an unknown space id', () => {
    const before = run({ type: 'setBrief', brief })
    expect(journeyReducer(before, { type: 'selectSpace', spaceId: 'nope' })).toBe(before)
  })

  it('keeps the draft when the same space is selected again, resets it for another space', () => {
    const s = run(
      { type: 'selectSpace', spaceId: 'rakah-warehouse' },
      { type: 'updateDraft', patch: { items: [{ itemId: 'lighting', qty: 1 }], quantity: 6 } },
    )
    expect(journeyReducer(s, { type: 'selectSpace', spaceId: 'rakah-warehouse' })).toBe(s)
    expect(journeyReducer(s, { type: 'selectSpace', spaceId: 'aqrabiyah-shopfront' }).draft).toMatchObject({
      spaceId: 'aqrabiyah-shopfront',
      quantity: 5,
      items: [],
    })
  })

  it('patches the draft, and does nothing without one', () => {
    const s = run({ type: 'selectSpace', spaceId: 'rakah-warehouse' }, { type: 'updateDraft', patch: { unit: 'day', quantity: 1 } })
    expect(s.draft).toMatchObject({ unit: 'day', quantity: 1 })
    expect(journeyReducer(INITIAL_JOURNEY, { type: 'updateDraft', patch: { quantity: 9 } })).toBe(INITIAL_JOURNEY)
  })

  it('confirms a valid draft: keeps the reference and guests, clears the draft', () => {
    const s = run({ type: 'setBrief', brief }, { type: 'selectSpace', spaceId: 'rakah-warehouse' }, confirm)
    expect(s.draft).toBeNull()
    expect(s.confirmed).toMatchObject({ spaceId: 'rakah-warehouse', reference: 'MS7-1234', guests: 80, quantity: 5, example: false })
  })

  it('adds a confirmed booking to the top of bookings, after the example', () => {
    const s = run({ type: 'selectSpace', spaceId: 'rakah-warehouse' }, confirm)
    expect(s.bookings.map((b) => b.reference)).toEqual(['MS7-1234', EXAMPLE_BOOKING.reference])
  })

  it('toggles the shortlist and ignores unknown spaces', () => {
    const on = run({ type: 'toggleShortlist', spaceId: 'rakah-warehouse' }, { type: 'toggleShortlist', spaceId: 'beach-villa' })
    expect(on.shortlist).toEqual(['rakah-warehouse', 'beach-villa'])
    expect(journeyReducer(on, { type: 'toggleShortlist', spaceId: 'rakah-warehouse' }).shortlist).toEqual(['beach-villa'])
    expect(journeyReducer(on, { type: 'toggleShortlist', spaceId: 'nope' })).toBe(on)
  })

  it('remembers the last path per tab', () => {
    const s = run({ type: 'setTabPath', tab: 'explore', path: '/space/beach-villa' })
    expect(s.tabStacks).toEqual({ ...INITIAL_JOURNEY.tabStacks, explore: '/space/beach-villa' })
    expect(journeyReducer(s, { type: 'setTabPath', tab: 'today', path: 'no-slash' })).toBe(s)
  })

  it('sets owner live and demo switches; reset keeps Reduce motion only', () => {
    const s = run({ type: 'setOwnerLive', live: true }, { type: 'setDemo', patch: { reduceMotion: true, autopilot: true } })
    expect(s.ownerLive).toBe(true)
    expect(s.demo).toEqual({ autopilot: true, reduceMotion: true })
    const r = journeyReducer(s, { type: 'reset' })
    expect(r).toEqual({ ...INITIAL_JOURNEY, demo: { autopilot: false, reduceMotion: true } })
  })

  it('refuses to confirm an invalid booking or a missing draft', () => {
    const below = run({ type: 'selectSpace', spaceId: 'rakah-warehouse' }, { type: 'updateDraft', patch: { quantity: 4 } })
    expect(journeyReducer(below, confirm)).toBe(below)
    expect(journeyReducer(INITIAL_JOURNEY, confirm)).toBe(INITIAL_JOURNEY)
  })

  it('resets to an empty journey', () => {
    expect(run({ type: 'setBrief', brief }, { type: 'selectSpace', spaceId: 'rakah-warehouse' }, { type: 'reset' })).toEqual(INITIAL_JOURNEY)
  })

  it('never mutates the previous state', () => {
    const s = Object.freeze(run({ type: 'setBrief', brief }, { type: 'selectSpace', spaceId: 'rakah-warehouse' }))
    const snapshot = JSON.stringify(s)
    journeyReducer(s, { type: 'updateDraft', patch: { items: [{ itemId: 'av', qty: 1 }] } })
    journeyReducer(s, confirm)
    expect(JSON.stringify(s)).toBe(snapshot)
  })
})

describe('makeReference', () => {
  it('makes a four-digit SR reference', () => {
    expect(makeReference(() => 0)).toBe('MS7-1000')
    expect(makeReference(() => 0.9999)).toBe('MS7-9999')
    expect(makeReference()).toMatch(/^MS7-\d{4}$/)
  })
})

describe('confirmedBreakdown', () => {
  it('works the price out from the confirmed inputs including track deposit hold', () => {
    const s = run(
      { type: 'selectSpace', spaceId: 'rakah-warehouse' },
      { type: 'updateDraft', patch: { items: [{ itemId: 'security', qty: 5 }], track: 'professional' } },
      confirm,
    )
    const expected = priceBooking({
      space: getSpace('rakah-warehouse')!,
      unit: 'hour',
      quantity: 5,
      addOnIds: ['security'],
      track: 'professional',
    })
    expect(confirmedBreakdown(s.confirmed!)).toEqual(expected)
    expect(confirmedBreakdown(s.confirmed!).depositHold).toBe(2000)
  })
  it('prices off-peak hours like Book and checkout, so the Pass total matches', () => {
    // The Rakah Warehouse: SAR 450 an hour, SAR 380 off-peak Sun–Wed 14:00–17:00. Sun 13 Dec 14:00–19:00: 3 of 5 hours off-peak.
    const s = run(
      { type: 'selectSpace', spaceId: 'rakah-warehouse' },
      { type: 'updateDraft', patch: { date: '2026-12-13', startTime: '14:00' } },
      confirm,
    )
    const space = getSpace('rakah-warehouse')!
    const atBook = priceBooking({ space, unit: 'hour', quantity: 5, offPeakHours: 3, track: s.confirmed!.track, guests: s.confirmed!.guests, choices: s.confirmed!.choices, items: s.confirmed!.items, catalogue: bookingCatalogue('rakah-warehouse') })
    const onPass = confirmedBreakdown(s.confirmed!)
    expect(onPass.spaceLine.amount).toBe(450 * 2 + 380 * 3)
    expect(onPass.total).toBe(atBook.total)
    expect(onPass.total).toBeLessThan(confirmedBreakdown({ ...s.confirmed!, startTime: '18:00' }).total)
  })
})

describe('loadJourney / saveJourney', () => {
  const full: JourneyState = run(
    { type: 'setBrief', brief },
    { type: 'selectSpace', spaceId: 'aqrabiyah-shopfront' },
    { type: 'updateDraft', patch: { items: [{ itemId: 'furniture', qty: 1 }, { itemId: 'cleaning', qty: 1 }], paymentMethod: 'mada', signatoryName: 'Sara Al-Qahtani', startTime: '16:00' } },
    { type: 'toggleShortlist', spaceId: 'beach-villa' },
    { type: 'setTabPath', tab: 'spaces', path: '/owner/price' },
    { type: 'setOwnerLive', live: true },
    { type: 'setDemo', patch: { reduceMotion: true } },
  )

  it('round-trips through storage', () => {
    const storage = memoryStorage()
    saveJourney(storage, full)
    expect(loadJourney(storage)).toEqual(full)
  })

  it('never saves the autopilot as running', () => {
    const storage = memoryStorage()
    saveJourney(storage, { ...full, demo: { autopilot: true, reduceMotion: true } })
    expect(loadJourney(storage).demo).toEqual({ autopilot: false, reduceMotion: true })
  })

  it('drops a bad start time and repairs bookings', () => {
    const saved = { ...full, draft: { ...full.draft, startTime: '25:00' }, bookings: 'x' }
    const loaded = loadJourney(memoryStorage({ [STORAGE_KEY]: JSON.stringify(saved) }))
    expect(loaded.draft?.startTime).toBeNull()
    expect(loaded.bookings).toEqual([EXAMPLE_BOOKING])
  })

  it('removes the key for an empty journey (Reset demo)', () => {
    const storage = memoryStorage()
    saveJourney(storage, full)
    saveJourney(storage, INITIAL_JOURNEY)
    expect(storage.data[STORAGE_KEY]).toBeUndefined()
  })

  it('drops a draft or confirmation whose space no longer exists', () => {
    const saved = { ...full, draft: { ...full.draft, spaceId: 'gone' }, confirmed: { ...full.draft, spaceId: 'gone', reference: 'MS7-1', confirmedAt: 'x' } }
    const loaded = loadJourney(memoryStorage({ [STORAGE_KEY]: JSON.stringify(saved) }))
    expect(loaded.brief).toEqual(brief)
    expect(loaded.draft).toBeNull()
    expect(loaded.confirmed).toBeNull()
  })
})

describe('host state (owner UX pass)', () => {
  it('keeps only answers to waiting requests and prices as a pair', () => {
    const h = sanitizeJourney({ host: { answers: { 'req-noura': 'approved', 'bk-reem': 'declined', nope: 'approved', 'req-hessa': 'maybe' }, pricePerHour: 400, pricePerDay: null, blockedDates: ['2026-12-20', 'x'], paused: true } }).host
    expect(h.answers).toEqual({ 'req-noura': 'approved' })
    expect(h.pricePerHour).toBeNull()
    expect(h.blockedDates).toEqual(['2026-12-20'])
    expect(h.paused).toBe(true)
  })

  it('answers, undoes and resets', () => {
    let s = journeyReducer(INITIAL_JOURNEY, { type: 'answerRequest', id: 'req-faisal', answer: 'declined', reason: 'Too many guests' })
    expect(s.host.declineReasons['req-faisal']).toBe('Too many guests')
    s = journeyReducer(s, { type: 'answerRequest', id: 'req-faisal', answer: null })
    expect(s.host.answers).toEqual({})
    expect(journeyReducer(s, { type: 'answerRequest', id: 'bk-reem', answer: 'approved' })).toBe(s)
    s = journeyReducer(s, { type: 'setHostPrice', pricePerHour: 400, pricePerDay: 2800 })
    expect(journeyReducer(s, { type: 'reset' }).host).toEqual(INITIAL_JOURNEY.host)
  })
})

describe('vendor demo seed (04 Vendor V1)', () => {
  it('builds five live orders dated relative to the day, one of them today', () => {
    const orders = demoVendorOrders('2026-12-09', new Date(2026, 11, 9, 9, 10))
    expect(orders).toHaveLength(5)
    expect(new Set(orders.map((o) => o.id)).size).toBe(5)
    expect(orders.filter((o) => o.date === '2026-12-09').map((o) => o.id)).toEqual(['VO-3104-1'])
    expect(orders.find((o) => o.id === 'VO-3090-1')!.date).toBe('2026-12-08')
    expect(orders.find((o) => o.id === 'VO-3102-1')!.date).toBe('2026-12-10')
    expect(orders.map((o) => o.status)).toEqual(['requested', 'quote-needed', 'accepted', 'access-approved', 'completed'])
  })

  it('puts today’s arrival about two hours ahead, on the half hour, between 08:00 and 20:00', () => {
    expect(todayJobArrival(new Date(2026, 11, 9, 9, 10))).toBe('11:00')
    expect(todayJobArrival(new Date(2026, 11, 9, 9, 40))).toBe('11:30')
    expect(todayJobArrival(new Date(2026, 11, 9, 3, 0))).toBe('08:00')
    expect(todayJobArrival(new Date(2026, 11, 9, 22, 15))).toBe('20:00')
  })

  it('a fresh journey has three orders to answer, a job today and a payout on its way', () => {
    const today = localToday()
    const mine = INITIAL_JOURNEY.vendor.orders.filter((o) => o.vendorId === 'dana-print')
    expect(mine.filter((o) => vendorSegment(o) === 'new')).toHaveLength(3)
    expect(mine.some((o) => o.date === today && o.status === 'access-approved')).toBe(true)
    expect(mine.some((o) => payoutState(o, today).kind === 'pending')).toBe(true)
    // The seeded booking's orders and the November history are kept.
    expect(INITIAL_JOURNEY.vendor.orders.filter((o) => o.bookingRef === 'MS7-2048')).toHaveLength(2)
    for (const id of ['VO-1733-1', 'VO-2911-1']) expect(mine.some((o) => o.id === id)).toBe(true)
    expect(INITIAL_JOURNEY.vendor.paused).toBe(false)
  })

  it('reset rebuilds every seeded order from its first state', () => {
    let s = journeyReducer(INITIAL_JOURNEY, { type: 'vendorAction', orderId: 'VO-3101-1', action: 'accept', ctx: { by: 'vendor', at: '2026-12-09T08:00:00.000Z' } })
    s = journeyReducer(s, { type: 'setVendorPaused', paused: true })
    expect(s.vendor.orders.find((o) => o.id === 'VO-3101-1')!.status).toBe('accepted')
    const r = journeyReducer({ ...s, vendor: { ...s.vendor, orders: [] } }, { type: 'reset' })
    expect(r.vendor.orders.map((o) => [o.id, o.status])).toEqual(INITIAL_JOURNEY.vendor.orders.map((o) => [o.id, o.status]))
    expect(r.vendor.paused).toBe(false)
  })

  it('pauses and sanitizes the pause flag', () => {
    const s = journeyReducer(INITIAL_JOURNEY, { type: 'setVendorPaused', paused: true })
    expect(s.vendor.paused).toBe(true)
    expect(journeyReducer(s, { type: 'setVendorPaused', paused: true })).toBe(s)
    expect(sanitizeJourney(JSON.parse(JSON.stringify(s))).vendor.paused).toBe(true)
    expect(sanitizeJourney({ vendor: { orders: [], paused: 'yes' } }).vendor.paused).toBe(false)
  })
})
