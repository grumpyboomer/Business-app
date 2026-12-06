import { describe, expect, it } from 'vitest'
import { COMMISSION_RATE } from '../config/business'
import { EXAMPLE_LISTING } from '../data/owner'
import { sentHoursAgo } from '../data/ownerDemo'
import { INITIAL_VENDOR } from './journey'
import { answerBy, answerByLabel, eventDayPlan, nextEvent, bookedDays, hostMonths, hostPayouts, hostRequests, hoursLeft, isUrgent, listingSpace, ownerEarnings, requestsIn, timeLeftLabel, timeLeftSpoken } from './owner'

/** Owner earnings are money on screen, so the totals are checked by hand here. */
describe('ownerEarnings', () => {
  const space = listingSpace(EXAMPLE_LISTING, { hourly: 400, daily: 2800 })

  it('prices each sample booking at the owner rates and takes the commission off', () => {
    const e = ownerEarnings(space, [
      { date: '2026-12-03', event: 'shoot', renter: 'x', unit: 'hour', quantity: 5 }, // 2,000
      { date: '2026-12-10', event: 'workshop', renter: 'x', unit: 'day', quantity: 2 }, // 5,600
    ])
    expect(e.gross).toBe(7600)
    expect(e.commission).toBe(7600 * COMMISSION_RATE)
    expect(e.payout).toBe(7600 - 7600 * COMMISSION_RATE)
    expect(e.rows.map((r) => r.gross)).toEqual([2000, 5600])
  })

  it('names the listing and marks every day of a multi-day booking as booked', () => {
    expect(space.name).toBe('Al Rakah warehouse')
    expect(listingSpace({ ...EXAMPLE_LISTING, name: '' }, { hourly: 1, daily: 7 }).name).toBe('Your warehouse')
    const days = bookedDays([{ date: '2026-12-31', event: 'pop-up', renter: 'x', unit: 'day', quantity: 2 }])
    expect([...days.keys()]).toEqual(['2026-12-31', '2027-01-01'])
  })
})

/** The demo host's numbers must agree across Today, Requests and Earnings. */
describe('demo host', () => {
  const none = { answers: {}, declineReasons: {} }

  it('sorts requests into pending, upcoming and past, and an answer moves them', () => {
    const all = hostRequests(none)
    expect(requestsIn(all, 'pending').map((r) => r.id)).toEqual(['req-noura', 'req-faisal', 'req-hessa'])
    const after = hostRequests({ answers: { 'req-noura': 'approved', 'req-hessa': 'declined' }, declineReasons: {} })
    expect(requestsIn(after, 'pending').map((r) => r.id)).toEqual(['req-faisal'])
    expect(requestsIn(after, 'upcoming')[0].id).toBe('bk-reem')
    expect(requestsIn(after, 'upcoming').map((r) => r.id)).toContain('req-noura')
    expect(requestsIn(after, 'past').find((r) => r.id === 'req-hessa')?.status).toBe('declined')
  })

  it('prices bookings at the rooftop rates minus the commission', () => {
    const r = hostRequests(none).find((x) => x.id === 'bk-lama')!
    expect(r.gross).toBe(2600)
    expect(r.payout).toBe(2600 * (1 - COMMISSION_RATE))
    expect(hostRequests(none).find((x) => x.id === 'bk-reem')!.end).toBe('23:00')
  })

  it('adds up the months and payouts from the same bookings', () => {
    const all = hostRequests(none)
    const months = hostMonths(all)
    const dec = months.find((m) => m.month === '2026-12')!
    expect(dec.earned).toBe(1710)
    expect(dec.booked).toBe(1710 + 2052 + 1710 + 2340)
    expect(months.find((m) => m.month === '2026-11')!.earned).toBe(1710 * 3 + 2052)
    const payouts = hostPayouts(all)
    expect(payouts[0]).toMatchObject({ status: 'scheduled', amount: 1710 })
    expect(payouts.filter((p) => p.date.startsWith('2026-11')).reduce((t, p) => t + p.amount, 0)).toBe(1710 * 2 + 2052)
    const approved = hostMonths(hostRequests({ answers: { 'req-noura': 'approved' }, declineReasons: {} }))
    expect(approved.find((m) => m.month === '2026-12')!.booked).toBe(dec.booked + 1710)
  })
})

/** WP-2: the 24-hour answer window on pending requests. */
describe('answer window', () => {
  const now = Date.parse('2026-12-05T07:00:00Z') // Sat 5 Dec, 10:00 in Riyadh
  const ago = (h: number) => new Date(now - h * 3_600_000).toISOString()

  it('counts down from 24 hours', () => {
    expect(hoursLeft(ago(2), now)).toBe(22)
    expect(timeLeftLabel(hoursLeft(ago(2), now))).toBe('22 h left')
    expect(timeLeftLabel(hoursLeft(ago(21), now))).toBe('3 h left')
    expect(timeLeftLabel(hoursLeft(ago(23.5), now))).toBe('Less than 1 h left')
    expect(hoursLeft(ago(25), now)).toBe(0)
    expect(timeLeftLabel(hoursLeft(ago(25), now))).toBe('Due now')
  })

  it('turns urgent at 6 hours and reads well on VoiceOver', () => {
    expect(isUrgent(hoursLeft(ago(21), now))).toBe(true)
    expect(isUrgent(hoursLeft(ago(18), now))).toBe(true)
    expect(isUrgent(hoursLeft(ago(17.9), now))).toBe(false)
    expect(timeLeftSpoken(2.6)).toBe('3 hours left to answer')
    expect(timeLeftSpoken(1)).toBe('1 hour left to answer')
    expect(timeLeftLabel(21.99)).toBe('22 h left')
  })

  it('says when the answer is due, in Saudi time', () => {
    expect(answerBy(ago(0))).toBe('2026-12-06T07:00:00.000Z')
    expect(answerByLabel(answerBy(ago(0)))).toBe('Sun 6 Dec, 10:00')
  })

  it('gives pending requests a deadline, and keeps it through an answer and its undo', () => {
    const none = { answers: {}, declineReasons: {} }
    const opened = Date.now()
    const at = (id: string, answers = {}) => hostRequests({ answers, declineReasons: {} }, [], null, opened).find((r) => r.id === id)!
    expect(Math.round(at('req-noura').hoursLeft!)).toBe(22)
    expect(Math.round(at('req-hessa').hoursLeft!)).toBe(3)
    expect(at('req-hessa').answerBy).toBe(answerBy(sentHoursAgo(21)))
    expect(at('req-noura', { 'req-noura': 'approved' }).hoursLeft).toBeNull()
    expect(at('bk-reem').answerBy).toBeNull()
    expect(at('req-noura', none).hoursLeft).toBe(at('req-noura').hoursLeft)
  })
})

/** WP-4: the event-day card on Today. */
describe('event day', () => {
  const all = hostRequests({ answers: {}, declineReasons: {} })

  it('picks the next confirmed booking within 7 days', () => {
    expect(nextEvent(all, '2026-12-05')?.id).toBe('bk-reem')
    expect(nextEvent(all, '2026-12-11')?.id).toBe('bk-omar')
    expect(nextEvent(all, '2026-12-25')).toBeNull()
  })

  it('merges vendor arrivals with the guests, sorted by time', () => {
    const reem = all.find((r) => r.id === 'bk-reem')!
    const plan = eventDayPlan(reem, INITIAL_VENDOR.orders)
    expect(plan.vendors).toHaveLength(2)
    expect(plan.steps.map((s) => s.time)).toEqual(['16:30', '17:00', '17:45', '18:00', '23:00', '23:45'])
    expect(plan.steps.map((s) => s.kind)).toEqual(['arrive', 'arrive', 'setup', 'guests', 'end', 'packed'])
  })

  it('uses the vendor orders a booking already has', () => {
    const sara = all.find((r) => r.id === 'bk-sara')!
    const plan = eventDayPlan(sara, INITIAL_VENDOR.orders)
    expect(plan.steps.filter((s) => s.kind === 'arrive').map((s) => s.time)).toEqual(['16:15', '16:30'])
    expect(plan.steps.at(-1)).toMatchObject({ kind: 'packed', time: '22:20' })
  })
})
