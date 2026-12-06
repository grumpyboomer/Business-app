import { describe, expect, it } from 'vitest'
import { assistantReply, type BookingSummary, formatDay, parseDay, QUICK_REPLIES, RULE_LABEL, spaceNamedIn, welcome, type AssistantReply } from './assistant'
import { PERMIT_DISCLAIMER } from './permits'

// Thursday 3 December 2026 (local time), the day this was written.
const TODAY = new Date(2026, 11, 3)
const allText = (r: AssistantReply) => [...r.text, r.action?.label ?? '', r.link?.label ?? ''].join(' ')

/** Guardrails from the handoff: no final permit advice, big bookings go to a person, Arabic in Arabic. */
describe('assistantReply guardrails', () => {
  it('says it is an AI assistant in its first message, in English and Arabic', () => {
    expect(welcome('en').text[0]).toMatch(/AI assistant/)
    expect(welcome('ar').text[0]).toContain('الذكاء الاصطناعي')
  })

  it('never gives final permit advice, in English or Arabic', () => {
    const en = assistantReply('Is the space licensed?')
    expect(en.text).toContain(PERMIT_DISCLAIMER)
    const ar = assistantReply('هل المكان مرخص؟')
    expect(ar.lang).toBe('ar')
    expect(ar.text.join(' ')).toContain('ليست استشارة نهائية')
  })

  it('hands larger bookings and requests for a person to a coordinator', () => {
    expect(assistantReply('Event for 150 guests').handoff).toBe(true)
    expect(assistantReply('Can I talk to a person?').handoff).toBe(true)
    expect(assistantReply('حفلة لـ 120 ضيف').handoff).toBe(true)
    expect(assistantReply('Workshop for 20 people in Dammam').handoff).toBeUndefined()
    // Even a booking request goes to a person when it is big.
    const big = assistantReply('Book the Rakah Warehouse on Thursday for 120 guests', { today: TODAY })
    expect(big.handoff).toBe(true)
    expect(big.action).toBeUndefined()
  })

  it('uses no exclamation marks, no first-person "I" and no promises in any reply', () => {
    const replies = [welcome('en'), welcome('ar'), ...QUICK_REPLIES.map((q) => assistantReply(q, { today: TODAY, draftSpaceId: 'rakah-warehouse' }))]
    for (const r of replies) {
      const t = allText(r)
      expect(t).not.toContain('!')
      expect(t).not.toMatch(/\bI('m| am| can|'ll)?\b/)
      expect(t).not.toMatch(/guarantee/i)
    }
  })

  it('names the rule that answered, for the "Why this answer" sheet', () => {
    const r = assistantReply('Is the space licensed?')
    expect(r.rule).toBe('permits')
    expect(r.matched?.toLowerCase()).toBe('licensed')
    for (const q of QUICK_REPLIES) expect(RULE_LABEL[assistantReply(q, { today: TODAY }).rule]).toBeTruthy()
  })
})

describe('assistantReply answers', () => {
  it('shows example spaces in the city asked for', () => {
    const r = assistantReply('Spaces in Khobar this weekend?')
    expect(r.spaces?.length).toBeGreaterThan(0)
    expect(r.spaces?.[0].detail).toContain('Al Khobar')
    const ar = assistantReply('أماكن في الدمام')
    expect(ar.lang).toBe('ar')
    expect(ar.spaces?.[0].detail).toContain('Dammam')
  })

  it('answers every quick reply with something other than the fallback', () => {
    for (const q of QUICK_REPLIES) expect(assistantReply(q, { today: TODAY }).rule).not.toBe('fallback')
  })

  it('falls back politely on anything else', () => {
    const r = assistantReply('what is the meaning of life')
    expect(r.rule).toBe('fallback')
    expect(r.text[0]).toMatch(/scripted demo/)
  })

  it('does not read "corporate" as a price question', () => {
    expect(assistantReply('corporate offsite in Dhahran').rule).toBe('spaces')
  })
})

describe('assistant demo actions', () => {
  it('offers to start a booking at the named space on the named day', () => {
    const r = assistantReply('Book the Rakah Warehouse on Thursday', { today: TODAY })
    expect(r.rule).toBe('start-booking')
    expect(r.action).toEqual({ kind: 'startBooking', spaceId: 'rakah-warehouse', date: '2026-12-10', label: `Start booking for ${formatDay('2026-12-10')}` })
    expect(r.spaces?.[0].id).toBe('rakah-warehouse')
  })

  it('books the space last talked about when none is named', () => {
    const r = assistantReply('Can I book it tomorrow?', { today: TODAY, lastSpaceId: 'corniche-rooftop' })
    expect(r.action).toMatchObject({ kind: 'startBooking', spaceId: 'corniche-rooftop', date: '2026-12-04' })
  })

  it('changes the date of the booking in progress', () => {
    const r = assistantReply('Move my booking to Friday', { today: TODAY, draftSpaceId: 'rakah-warehouse' })
    expect(r.rule).toBe('change-date')
    expect(r.action).toMatchObject({ kind: 'setDate', date: '2026-12-04' })
    expect(r.text[0]).toContain('The Rakah Warehouse')
  })

  it('AC-B3: says nothing is booked yet and offers Find a space when there is nothing to move', () => {
    const r = assistantReply('Move my booking to Friday', { today: TODAY })
    expect(r.text[0]).toMatch(/nothing booked yet/)
    expect(r.link?.label).toBe('Find a space')
    expect(r.action).toMatchObject({ kind: 'startBooking', spaceId: 'rakah-warehouse', date: '2026-12-04' })
  })

  it('asks which day when a date change names none', () => {
    const r = assistantReply('Can I change the date?', { today: TODAY, draftSpaceId: 'rakah-warehouse' })
    expect(r.rule).toBe('change-date')
    expect(r.action).toBeUndefined()
  })

  it('sends early set-up requests to the owner of the space in progress', () => {
    const r = assistantReply('Ask the owner for early set-up', { draftSpaceId: 'corniche-rooftop' })
    // No booking yet: it becomes a question to the host, not a change request.
    expect(r.action).toMatchObject({ kind: 'askOwner', spaceId: 'corniche-rooftop', request: 'Set-up access 1 hour early', threadId: null, bookingRef: null, host: 'Majed', label: 'Ask Majed' })
    expect(r.text.join(' ')).toMatch(/Majed, the host of Corniche View Rooftop/)
  })

  it('handles Arabic actions in Arabic', () => {
    const r = assistantReply('احجز مستودع يوم الخميس', { today: TODAY })
    expect(r.lang).toBe('ar')
    expect(r.action).toMatchObject({ kind: 'startBooking', date: '2026-12-10' })
  })
})

describe('parseDay', () => {
  it('reads tomorrow, weekdays and day-month, relative to today', () => {
    expect(parseDay('tomorrow', TODAY)).toBe('2026-12-04')
    expect(parseDay('بكرة', TODAY)).toBe('2026-12-04')
    expect(parseDay('on Saturday', TODAY)).toBe('2026-12-05')
    // Today's weekday means next week.
    expect(parseDay('Thursday', TODAY)).toBe('2026-12-10')
    expect(parseDay('الجمعة', TODAY)).toBe('2026-12-04')
    expect(parseDay('10 Dec', TODAY)).toBe('2026-12-10')
    expect(parseDay('2 January', TODAY)).toBe('2027-01-02')
    expect(parseDay('sunset dinner', TODAY)).toBeNull()
    expect(parseDay('31 Feb', TODAY)).toBeNull()
  })
})

describe('spaceNamedIn', () => {
  it('finds example spaces by their distinctive words', () => {
    expect(spaceNamedIn('the rakah warehouse')?.id).toBe('rakah-warehouse')
    expect(spaceNamedIn('Corniche rooftop please')?.id).toBe('corniche-rooftop')
    expect(spaceNamedIn('a big hall')).toBeUndefined()
  })
})

/** BK-B: the chat knows the upcoming confirmed bookings and never changes one (P0-3, P0-5, P1-10). */
describe('booking-aware replies', () => {
  const booking: BookingSummary = {
    reference: 'MS7-4391',
    spaceId: 'rakah-warehouse',
    date: '2026-12-17',
    startTime: '17:00',
    endTime: '22:00',
    occasion: 'team-day',
    guests: 48,
    status: 'confirmed',
    picks: ['Team experience: Coffee roasting class'],
    addOns: ['Saudi coffee and dates · 48 people'],
    vendors: [{ name: 'Qahwat Al Saha Cart', state: 'Waiting to confirm' }],
  }
  const draftOnly = { today: TODAY, draftSpaceId: 'corniche-rooftop' }
  const bookingOnly = { today: TODAY, bookings: [booking] }
  const both = { ...draftOnly, bookings: [booking] }
  const kinds = (ctx: object) => assistantReply('Can I move my booking to next Thursday?', ctx).action?.kind

  it('move: setDate on a plan only, openBooking whenever a confirmed booking exists', () => {
    expect([kinds(draftOnly), kinds(bookingOnly), kinds(both)]).toEqual(['setDate', 'openBooking', 'openBooking'])
  })

  it('AC-B1: names the booking, offers Open booking and never says the date changed', () => {
    const r = assistantReply('Can I move my booking to next Thursday?', bookingOnly)
    const t = allText(r)
    expect(t).toContain('MS7-4391')
    expect(t).toContain('Team day at The Rakah Warehouse')
    expect(r.action).toMatchObject({ kind: 'openBooking', ref: 'MS7-4391', label: 'Open booking MS7-4391' })
    expect(t).not.toMatch(/date changed|moved to/i)
    expect(t).toMatch(/request/)
  })

  it('fixes "your The …": the plan reply uses the space name on its own', () => {
    const r = assistantReply('Move my booking to Friday', { today: TODAY, draftSpaceId: 'rakah-warehouse' })
    expect(r.text[0]).not.toMatch(/your The/)
    expect(r.text[0]).toMatch(/plan/)
  })

  it('P1-10: "What does my booking include?" lists the picks, add-ons and vendors', () => {
    const r = assistantReply('What does my booking include?', bookingOnly)
    expect(r.rule).toBe('booking-info')
    const t = allText(r)
    for (const w of ['MS7-4391', 'The Rakah Warehouse', '17:00–22:00', 'Coffee roasting class', 'Saudi coffee and dates', 'Qahwat Al Saha Cart']) expect(t).toContain(w)
    expect(r.action?.kind).toBe('openBooking')
  })

  it('AC-B2: a host chip becomes an owner request for that booking', () => {
    const r = assistantReply('Ask the host for extra chairs (MS7-4391)', { ...bookingOnly, bookingRef: 'MS7-4391' })
    expect(r.action).toMatchObject({ kind: 'askOwner', spaceId: 'rakah-warehouse', request: 'Extra chairs', bookingRef: 'MS7-4391' })
    expect(r.action?.kind === 'askOwner' && r.action.threadId).toMatch(/^bk-MS7-4391-/)
    expect(allText(r)).toContain('MS7-4391')
  })

  it('CH-D: with a booking, an owner request goes to the host thread in Chat', () => {
    const sara = { ...bookingOnly, bookings: [{ reference: 'MS7-2048', spaceId: 'corniche-rooftop', date: '2026-12-17', startTime: '17:00', occasion: null, guests: 40, status: 'confirmed' as const }] }
    const r = assistantReply('Ask the owner for early set-up', sara)
    expect(r.action).toMatchObject({ kind: 'askOwner', threadId: 'bk-MS7-2048-majed-alqahtani', host: 'Majed', label: 'Send to Majed' })
    expect(allText(r)).toContain('in your chat about MS7-2048')
    expect(allText(r)).not.toMatch(/!/)
  })

  it('AC-B4: Arabic move and booking questions answer in Arabic about the booking', () => {
    const move = assistantReply('انقل حجزي إلى الخميس', bookingOnly)
    expect(move.lang).toBe('ar')
    expect(move.action?.kind).toBe('openBooking')
    expect(assistantReply('ماذا يشمل حجزي؟', bookingOnly).rule).toBe('booking-info')
  })
})
