import { describe, expect, it } from 'vitest'
import { initialVendor } from '../journey'
import { seedInbox } from './demo'
import { scriptedReplies } from './demoReplies'
import { messagesOf } from './rules'
import { SAVED_REPLIES, cannedDraft, draftRequest, fillPlaceholders, savedRepliesFor } from './smartHelp'
import { cannedTranslation, needsTranslate, viewerLang } from './translate'
import type { ChatRole, Message } from './types'

const NOW = new Date('2026-12-09T09:00:00.000Z')
const { threads, messages } = seedInbox(initialVendor('2026-12-09', NOW).orders, NOW)
const thread = (id: string) => threads.find((t) => t.id === id)!
const msgs = (id: string) => messagesOf(id, messages)

describe('saved replies', () => {
  it('fills {name} with a first name (a business keeps its name) and {date} with the event day', () => {
    const hessa = thread('enq-corniche-rooftop-1')
    expect(fillPlaceholders('Hi {name}, {date} is free.', hessa, 'owner')).toBe('Hi Hessa, Sat 26 Dec is free.')
    const dana = thread('bk-MS7-2048-dana-print')
    expect(fillPlaceholders('Hi {name}, see you {date}.', dana, 'renter')).toBe('Hi Dana Print House, see you Thu 17 Dec.')
    expect(fillPlaceholders('{date}', { ...hessa, context: {} }, 'owner')).toBe('the day')
  })

  it('leaves no placeholder and no exclamation mark in any role', () => {
    for (const role of ['renter', 'owner', 'vendor'] as ChatRole[]) {
      const t = threads.find((x) => x.participants.some((p) => p.role === role))!
      for (const r of savedRepliesFor(t, role)) {
        expect(r.text).not.toMatch(/[{}!]/)
      }
      expect(SAVED_REPLIES[role].length).toBeGreaterThanOrEqual(3)
    }
  })
})

describe('✦ Draft a reply', () => {
  it('answers the latest question as the person who will send it', () => {
    expect(cannedDraft(thread('enq-corniche-rooftop-1'), msgs('enq-corniche-rooftop-1'), 'owner')).toMatch(/^Hi Hessa, yes\. About half the space is in the shade/)
    expect(cannedDraft(thread('ov-MS7-2048-dana-print'), msgs('ov-MS7-2048-dana-print'), 'owner')).toContain('Gate B')
    expect(cannedDraft(thread('ov-MS7-2048-dana-print'), msgs('ov-MS7-2048-dana-print'), 'owner')).toContain('power socket')
    expect(cannedDraft(thread('enq-dana-print-1'), msgs('enq-dana-print-1'), 'vendor')).toMatch(/^Hi Faisal, yes, we can/)
  })

  it('never has an exclamation mark or a contact detail, for every demo thread and side', () => {
    for (const t of threads) {
      for (const p of t.participants) {
        const d = cannedDraft(t, msgs(t.id), p.role)
        expect(d).not.toMatch(/!/)
        expect(d).not.toMatch(/\d{9,}|@|https?:/)
      }
    }
  })

  it('sends the server only text messages, marked mine or theirs, with the booking line', () => {
    const r = draftRequest(thread('bk-MS7-2048-majed-alqahtani'), msgs('bk-MS7-2048-majed-alqahtani'), 'owner')
    expect(r.as).toEqual({ role: 'owner', name: 'Majed Al-Qahtani' })
    expect(r.to.name).toBe('Sara Al-Otaibi')
    expect(r.about).toContain('MS7-2048')
    expect(r.about).toContain('Thu 17 Dec')
    expect(r.messages.every((m) => m.text.trim())).toBe(true)
    expect(r.messages.at(-1)).toEqual({ mine: true, text: 'Yes, the lift opens at 3 pm for set-up. Use Gate B, the loading bay.' })
    expect(r.lang).toBe('en')
  })
})

describe('Translate', () => {
  it('has a canned translation for every demo line from the other side, both ways', () => {
    for (const m of messages) {
      if (m.from === 'system' || !m.text) continue
      const ar = cannedTranslation(m.text, 'ar')
      expect(ar, m.text).not.toBeNull()
      expect(cannedTranslation(ar!, 'en')).toBe(m.text)
    }
  })

  it('covers the canned replies, including the time pattern', () => {
    for (const t of threads) {
      for (const role of ['renter', 'owner', 'vendor'] as const) {
        if (!t.participants.some((p) => p.role === role)) continue
        for (const text of ['Is parking free?', 'Thanks', 'What time do you arrive?', 'Can we set up early?']) {
          const sent: Message = { id: 'x', threadId: t.id, from: role, at: NOW.toISOString(), kind: 'text', text, lang: 'en' }
          for (const r of scriptedReplies(t, sent)) if (r.text) expect(cannedTranslation(r.text, 'ar'), r.text).not.toBeNull()
        }
      }
    }
    expect(cannedTranslation('Could you come at 10:30 instead? The lift is booked until then.', 'ar')).toContain('10:30')
    expect(cannedTranslation('شكرًا، وصلت رسالتك. سأرد بالتفاصيل قريبًا.', 'en')).toBe('Thanks, I got your message. I will reply with the details soon.')
    expect(cannedTranslation('Something nobody wrote', 'ar')).toBeNull()
  })

  it('offers the link only under the other side’s text in another language', () => {
    const at = NOW.toISOString()
    const mine: Message = { id: 'a', threadId: 't', from: 'renter', at, kind: 'text', text: 'هل يمكن أن يبدأ التجهيز الساعة ٣ عصرًا؟', lang: 'ar' }
    const theirs: Message = { id: 'b', threadId: 't', from: 'owner', at, kind: 'text', text: 'The coffee cart can park next to Gate B too.', lang: 'en' }
    const lang = viewerLang([mine, theirs], 'renter')
    expect(lang).toBe('ar')
    expect(needsTranslate(theirs, 'renter', lang)).toBe(true)
    expect(needsTranslate(mine, 'renter', lang)).toBe(false)
    expect(needsTranslate(theirs, 'renter', 'en')).toBe(false)
    expect(needsTranslate({ ...theirs, from: 'system' }, 'renter', lang)).toBe(false)
    expect(viewerLang([theirs], 'renter')).toBe('en')
  })
})
