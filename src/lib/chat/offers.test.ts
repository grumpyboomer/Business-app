import { describe, expect, it } from 'vitest'
import { CATALOGUE } from '../../data/catalogue'
import { getSpace } from '../../data/spaces'
import { itemPrice, priceBooking } from '../pricing'
import {
  addQuoteToItems,
  canAccept,
  draftOffer,
  enquiryDraftPatch,
  enquiryHours,
  expiryFor,
  itemsFromQuote,
  liveStatus,
  quoteFor,
  quoteItemsFromText,
  validityLabel,
} from './offers'
import type { Thread } from './types'

const thread = (context: Thread['context']): Thread => ({
  id: 'enq-test-1',
  kind: 'enquiry',
  participants: [
    { role: 'renter', id: 'sara', name: 'Sara Al-Otaibi' },
    { role: 'owner', id: 'yousef', name: 'Yousef Al-Subaie' },
  ],
  context,
  status: 'question',
  createdAt: '2026-12-05T10:00:00.000Z',
  lastReadAt: {},
})

const sent = '2026-12-05T12:00:00.000Z'

describe('validity', () => {
  it('a host offer lasts 24 h and a vendor quote 3 days', () => {
    expect(expiryFor('offer', sent)).toBe('2026-12-06T12:00:00.000Z')
    expect(expiryFor('quote', sent)).toBe('2026-12-08T12:00:00.000Z')
  })

  it('a sent card turns expired at its expiry, and only a live sent card can be accepted', () => {
    const offer = { type: 'offer' as const, amountSAR: 900, detail: '', status: 'sent' as const, expiresAt: expiryFor('offer', sent) }
    expect(liveStatus(offer, new Date('2026-12-06T11:59:00.000Z'))).toBe('sent')
    expect(canAccept(offer, new Date('2026-12-06T11:59:00.000Z'))).toBe(true)
    expect(liveStatus(offer, new Date('2026-12-06T12:00:00.000Z'))).toBe('expired')
    expect(canAccept(offer, new Date('2026-12-06T12:00:00.000Z'))).toBe(false)
    expect(canAccept({ ...offer, status: 'draft' })).toBe(false)
    expect(canAccept({ ...offer, status: 'accepted' }, new Date(sent))).toBe(false)
  })

  it('labels time left in hours, then days', () => {
    const quote = { type: 'quote' as const, lines: [], totalSAR: 0, status: 'sent' as const, expiresAt: expiryFor('quote', sent) }
    expect(validityLabel(quote, new Date(sent))).toBe('Valid for 3 days')
    expect(validityLabel(quote, new Date('2026-12-07T13:00:00.000Z'))).toBe('Valid for 23 h')
    expect(validityLabel(quote, new Date('2026-12-09T00:00:00.000Z'))).toBe('Expired')
    expect(validityLabel({ ...quote, status: 'draft', expiresAt: undefined })).toBe('Valid for 3 days once sent')
  })
})

describe('host offer', () => {
  const villa = getSpace('beach-villa')!

  it('prices the space for the enquiry hours, as Book will', () => {
    const t = thread({ spaceId: villa.id, date: '2026-12-26', startTime: '16:00', endTime: '22:00', guests: 30 })
    const offer = draftOffer(t, villa)!
    expect(offer.status).toBe('draft')
    expect(offer.amountSAR).toBe(priceBooking({ space: villa, unit: 'hour', quantity: 6, guests: 30 }).spaceLine.amount)
    expect(offer.detail).toContain('6 hours')
    expect(offer.detail).not.toMatch(/SAR/)
  })

  it('never goes below the minimum hours', () => {
    const t = thread({ spaceId: villa.id, startTime: '16:00', endTime: '17:00' })
    expect(enquiryHours(t, villa)).toBe(villa.minHours)
  })
})

describe('vendor quote', () => {
  it('reads the items and quantities the renter asked for', () => {
    const items = quoteItemsFromText('dana-print', 'Can you print 4 roll-up banners for a launch of 80 people? We would also like 80 name badges.', 80)
    expect(items).toEqual([
      { itemId: 'name-badges', qty: 80 },
      { itemId: 'roll-up-banner', qty: 4 },
    ])
  })

  it('understands everyday words for an item', () => {
    expect(quoteItemsFromText('dana-print', 'Could you make 2 welcome signs and 30 name badges?', 30)).toEqual([
      { itemId: 'welcome-signage', qty: 2 },
      { itemId: 'name-badges', qty: 30 },
    ])
  })

  it('defaults per-person items to the guests and falls back to the first item', () => {
    expect(quoteItemsFromText('dana-print', 'We need name badges', 45)).toEqual([{ itemId: 'name-badges', qty: 45 }])
    const fallback = quoteItemsFromText('dana-print', 'Hello, are you free?', null)
    expect(fallback).toHaveLength(1)
  })

  it('prices lines as the plan does and adds up the total', () => {
    const quote = quoteFor([{ itemId: 'roll-up-banner', qty: 4 }, { itemId: 'name-badges', qty: 80 }])
    const banner = CATALOGUE.find((i) => i.id === 'roll-up-banner')!
    expect(quote.lines[0]).toEqual({ label: 'Roll-up banner × 4', amountSAR: itemPrice(banner, 4) })
    expect(quote.totalSAR).toBe(quote.lines[0].amountSAR + quote.lines[1].amountSAR)
  })

  it('accepting adds the quoted items to the plan', () => {
    const quote = quoteFor([{ itemId: 'roll-up-banner', qty: 4 }, { itemId: 'name-badges', qty: 80 }])
    const quoted = itemsFromQuote(quote, 'dana-print')
    expect(quoted).toEqual([{ itemId: 'roll-up-banner', qty: 4 }, { itemId: 'name-badges', qty: 80 }])
    const plan = addQuoteToItems([{ itemId: 'furniture', qty: 1 }, { itemId: 'name-badges', qty: 20 }], quoted)
    expect(plan).toEqual([{ itemId: 'furniture', qty: 1 }, { itemId: 'name-badges', qty: 80 }, { itemId: 'roll-up-banner', qty: 4 }])
  })
})

describe('request to book from a question', () => {
  it('fills only what the question knows', () => {
    const villa = getSpace('beach-villa')!
    expect(enquiryDraftPatch(thread({ spaceId: villa.id, date: '2026-12-26', startTime: '16:00', endTime: '22:00', guests: 30, occasion: 'birthday-party' }), villa)).toEqual({
      date: '2026-12-26', startTime: '16:00', unit: 'hour', quantity: 6, guests: 30, occasion: 'birthday-party',
    })
    expect(enquiryDraftPatch(thread({ spaceId: villa.id, date: '2026-12-26' }), villa)).toEqual({ date: '2026-12-26' })
  })
})
