import { CATALOGUE } from '../../data/catalogue'
import type { Space } from '../../data/types'
import type { CatalogueItem } from '../../data/vendorTypes'
import { toMinutes } from '../checkout'
import type { BookingDraft } from '../journey'
import { itemPrice, priceBooking, validateBooking, type ItemLine } from '../pricing'
import { dayLabel } from './rules'
import type { OfferCard, QuoteCard, Thread } from './types'

/**
 * Offers and quotes in chat (CH-H, PM-HANDOFF §2.2 rule 6). They are the only way to put a price in
 * a chat; a price typed as text carries no action.
 * - A host's **offer** prices the space for the enquiry's date and hours. It lasts 24 h once sent.
 *   Accepting it opens Book with the enquiry's values (nothing is held until the request is sent).
 * - A vendor's **quote** lists catalogue items with quantities. It lasts 3 days once sent.
 *   Accepting it adds the items to the renter's plan.
 * Prices come from lib/pricing.ts, so what the chat shows is what the plan and Book charge.
 */

export const OFFER_VALID_HOURS = 24
export const QUOTE_VALID_DAYS = 3

export type PriceCard = OfferCard | QuoteCard
export type PriceCardStatus = PriceCard['status']

/** When a card sent at `sentAt` stops being acceptable. */
export function expiryFor(type: PriceCard['type'], sentAt: Date | string): string {
  const t = new Date(sentAt).getTime()
  const hours = type === 'offer' ? OFFER_VALID_HOURS : QUOTE_VALID_DAYS * 24
  return new Date(t + hours * 3_600_000).toISOString()
}

/** The status to show now: a sent card past its expiry reads as expired. */
export function liveStatus(card: PriceCard, now: Date = new Date()): PriceCardStatus {
  if (card.status === 'sent' && card.expiresAt && new Date(card.expiresAt).getTime() <= now.getTime()) return 'expired'
  return card.status
}

/** Only a sent, unexpired card can be accepted. */
export const canAccept = (card: PriceCard, now: Date = new Date()) => liveStatus(card, now) === 'sent'

/** "Valid for 23 h", "Valid for 3 days", or "Expired". Before sending: how long it will last. */
export function validityLabel(card: PriceCard, now: Date = new Date()): string {
  const status = liveStatus(card, now)
  if (status === 'expired') return 'Expired'
  if (status === 'draft' || !card.expiresAt) return card.type === 'offer' ? `Valid for ${OFFER_VALID_HOURS} h once sent` : `Valid for ${QUOTE_VALID_DAYS} days once sent`
  const hours = Math.max(1, Math.ceil((new Date(card.expiresAt).getTime() - now.getTime()) / 3_600_000))
  return hours <= 48 ? `Valid for ${hours} h` : `Valid for ${Math.ceil(hours / 24)} days`
}

// ---------- Host offers ----------

/** Whole hours of the enquiry (its start and end), never below the space's minimum. */
export function enquiryHours(thread: Thread, space: Space): number {
  const { startTime, endTime } = thread.context
  if (!startTime || !endTime) return space.minHours
  const mins = toMinutes(endTime) - toMinutes(startTime)
  return Math.max(space.minHours, Math.round(mins / 60))
}

/** The host's draft offer: the space for the enquiry's hours, priced by the space's own rates. */
export function draftOffer(thread: Thread, space: Space): OfferCard | null {
  const hours = enquiryHours(thread, space)
  if (validateBooking(space, 'hour', hours)) return null
  const amount = priceBooking({ space, unit: 'hour', quantity: hours, guests: thread.context.guests ?? null }).spaceLine.amount
  const { date, startTime, endTime, guests } = thread.context
  const when = [date ? dayLabel(date) : null, startTime && endTime ? `${startTime}–${endTime}` : null, `${hours} hours`, guests ? `${guests} guests` : null]
  return { type: 'offer', amountSAR: amount, detail: `${space.name} · ${when.filter(Boolean).join(' · ')}`, status: 'draft' }
}

// ---------- Vendor quotes ----------

/** "Roll-up banner × 4": the line label a quote uses (and reads back in `itemsFromQuote`). */
export const quoteLineLabel = (item: CatalogueItem, qty: number) => `${item.name} × ${qty}`

/** The words a renter would use for an item: "Printed name badges" → "name badge". */
function keyword(item: CatalogueItem): string {
  return item.name.toLowerCase().replace(/^(printed|custom)\s+/, '').replace(/s$/, '')
}

function clampQty(item: CatalogueItem, qty: number): number {
  return Math.min(item.maxQty ?? Infinity, Math.max(item.minQty ?? 1, Math.round(qty)))
}

/**
 * The items a renter asked a vendor for, read from their words: "4 roll-up banners" → 4 × Roll-up
 * banner. Per-person items without a number default to the guest count; others to 1. Falls back to
 * the vendor's first priced item when nothing matches, so the vendor always has a draft to edit.
 */
export function quoteItemsFromText(vendorId: string, text: string, guests: number | null | undefined, catalogue: CatalogueItem[] = CATALOGUE): ItemLine[] {
  const own = catalogue.filter((i) => i.vendorId === vendorId && i.active && i.vendorCost !== null)
  const lower = text.toLowerCase()
  const lines: ItemLine[] = []
  for (const item of own) {
    // "welcome signage" also matches "welcome signs".
    const escaped = keyword(item).replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')
    const word = escaped.endsWith('age') ? `${escaped.slice(0, -3)}(?:age)?` : escaped
    if (!new RegExp(`${word}s?\\b`).test(lower)) continue
    const n = lower.match(new RegExp(`(\\d+)\\s+${word}`))
    const qty = n ? Number(n[1]) : item.unit === 'person' ? (guests ?? 1) : 1
    lines.push({ itemId: item.id, qty: clampQty(item, qty) })
  }
  if (lines.length === 0 && own[0]) lines.push({ itemId: own[0].id, qty: clampQty(own[0], own[0].unit === 'person' ? (guests ?? 1) : 1) })
  return lines
}

/** A quote for these items, priced as the plan prices them (vendor cost plus Masa7a's margin). */
export function quoteFor(items: ItemLine[], catalogue: CatalogueItem[] = CATALOGUE): QuoteCard {
  const lines = items.flatMap((l) => {
    const item = catalogue.find((i) => i.id === l.itemId)
    const amount = item ? itemPrice(item, l.qty) : null
    return item && amount !== null ? [{ label: quoteLineLabel(item, l.qty), amountSAR: amount }] : []
  })
  return { type: 'quote', lines, totalSAR: lines.reduce((s, l) => s + l.amountSAR, 0), status: 'draft' }
}

/** Reads a quote's lines back into plan items (the card stores labels and amounts only). */
export function itemsFromQuote(card: QuoteCard, vendorId: string, catalogue: CatalogueItem[] = CATALOGUE): ItemLine[] {
  return card.lines.flatMap((l) => {
    const m = l.label.match(/^(.*) × (\d+)$/)
    const item = m && catalogue.find((i) => i.vendorId === vendorId && i.name === m[1])
    return item && m ? [{ itemId: item.id, qty: Number(m[2]) }] : []
  })
}

/** The plan's items with a quote's items added (an item already there takes the quote's quantity). */
export function addQuoteToItems(current: ItemLine[], quoted: ItemLine[]): ItemLine[] {
  const byId = new Map(current.map((l) => [l.itemId, l]))
  for (const q of quoted) byId.set(q.itemId, { itemId: q.itemId, qty: q.qty })
  return [...byId.values()]
}

// ---------- Request to book from a question ----------

/** What Book fills in from a question thread: date, start, hours, guests and occasion. Only known values. */
export function enquiryDraftPatch(thread: Thread, space: Space): Partial<BookingDraft> {
  const c = thread.context
  const patch: Partial<BookingDraft> = {}
  if (c.date) patch.date = c.date
  if (c.startTime) patch.startTime = c.startTime
  if (c.startTime && c.endTime) {
    patch.unit = 'hour'
    patch.quantity = enquiryHours(thread, space)
  }
  if (c.guests) patch.guests = c.guests
  if (c.occasion) patch.occasion = c.occasion
  return patch
}
