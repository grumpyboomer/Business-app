import {
  ADDON_HOURS_PER_DAY,
  ADDON_MARGIN,
  COMMISSION_RATE,
  DEPOSIT_HOLD,
  RENTER_SERVICE_FEE_RATE,
  VAT_RATE,
  VAT_REGISTERED,
  type BookingUnit,
  type RenterTrack,
} from '../config/business'
import { CHOICE_GROUPS, type ChoiceGroupId } from '../config/occasions'
import { CATALOGUE } from '../data/catalogue'
import type { Space } from '../data/types'
import type { CatalogueItem, PriceUnit } from '../data/vendorTypes'

/** One catalogue item on a booking. `qty` counts hours, people, items or days, by the item's unit. */
export interface ItemLine {
  itemId: string
  qty: number
}

export type Choices = Partial<Record<ChoiceGroupId, string[]>>

export interface BookingInput {
  space: Space
  unit: BookingUnit
  /** Whole hours when unit = 'hour', whole days when unit = 'day'. */
  quantity: number
  /**
   * Shorthand for the original five add-ons (Masa7a Essentials), each once: per-booking items
   * count 1, hourly items count the booking's hours. Kept so older callers and tests still work.
   */
  addOnIds?: string[]
  /** Catalogue items with quantities (occasion-aware Plan sheet). */
  items?: ItemLine[]
  /** Picks in the occasion's "pick N" groups. */
  choices?: Choices
  /** Guests, for groups priced per person. */
  guests?: number | null
  /** Renter track determines the refundable security deposit hold (defaults to 'personal'). */
  track?: RenterTrack
  /** The catalogue to price from (vendor edits and the host's own extras). Defaults to CATALOGUE. */
  catalogue?: CatalogueItem[]
  /**
   * Hours of an hourly booking inside the space's off-peak window (lib/hours.ts `offPeakHoursOf`).
   * They cost the off-peak rate; the rest cost `pricePerHour`. Ignored for day bookings.
   */
  offPeakHours?: number
}

export interface PriceLine {
  /** 'space' for the venue line, an item id, or 'group:<id>' / 'extra:<id>' for choice groups. */
  id: string
  label: string
  amount: number
  /** Who delivers it (items and picks). */
  vendorId?: string
  /** What the vendor gets (before Masa7a's margin); null when the vendor prices it. */
  vendorCost?: number | null
  unit?: PriceUnit
  qty?: number
  /** A second, quieter line under the label (e.g. "40 people"), for choice-group lines. */
  detail?: string
}

export interface PriceBreakdown {
  spaceLine: PriceLine
  /** Items and choice-group lines (whole riyals each). */
  addOnLines: PriceLine[]
  /** Items the vendor prices later (amount 0). Any of them turns the booking into a request. */
  quoteLines: PriceLine[]
  /** True when a vendor still has to price part of the booking. */
  request: boolean
  subtotal: number
  /** Masa7a renter service fee (5% of venue subtotal only). */
  serviceFee: number
  /** VAT on Masa7a's service fee: 0 until Masa7a is VAT-registered (Financial Brief p. 2). */
  vat: number
  total: number
  /** Refundable deposit hold (a hold, not a charge; excluded from total). */
  depositHold: number
  /** Owner side: what the owner receives for the space after commission. */
  ownerPayout: number
  commission: number
  /** Masa7a's take: commission + renter service fee + add-on margin (shown on owner/finance views, not to renters). */
  platformRevenue: number
}

/** Why a booking can't be priced yet. The UI shows `message`; nothing throws during normal input. */
export type BookingProblem =
  | { kind: 'invalid-quantity'; message: string }
  | { kind: 'below-minimum'; minHours: number; message: string }

const round = (n: number) => Math.round(n * 100) / 100
/** Renter-facing amounts are whole riyals (demo: easier to read; lines still add up to the total). */
const riyal = (n: number) => Math.round(n)

/** Hours an hourly add-on is charged for on this booking. */
export function addOnHours(unit: BookingUnit, quantity: number): number {
  return unit === 'hour' ? quantity : quantity * ADDON_HOURS_PER_DAY
}

/** Days a per-day item is charged for on this booking. */
export const bookingDays = (unit: BookingUnit, quantity: number) => (unit === 'day' ? quantity : 1)

/** What the renter pays for a vendor cost: the cost plus Masa7a's margin, in whole riyals. */
export const withMargin = (vendorCost: number) => riyal(vendorCost * (1 + ADDON_MARGIN))

/** What the vendor gets for `qty` of an item (null when the vendor prices it). */
export function itemVendorCost(item: CatalogueItem, qty: number): number | null {
  if (item.vendorCost === null) return null
  return item.unit === 'booking' ? item.vendorCost : item.vendorCost * qty
}

/** What the renter pays for `qty` of an item: vendor cost plus Masa7a's margin (null: priced by the vendor). */
export function itemPrice(item: CatalogueItem, qty: number): number | null {
  const cost = itemVendorCost(item, qty)
  return cost === null ? null : withMargin(cost)
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** "60 people", "3 h", "× 2", "2 days" or '' for a per-booking item. */
export function qtyLabel(unit: PriceUnit, qty: number): string {
  if (unit === 'hour') return `${qty} h`
  if (unit === 'person') return qty === 1 ? '1 person' : `${qty} people`
  if (unit === 'item') return `× ${qty}`
  if (unit === 'day') return plural(qty, 'day')
  return ''
}

/** "SAR 18 per person" style unit price (before the line's quantity). */
export function unitPriceLabel(item: CatalogueItem): string {
  if (item.vendorCost === null) return 'Priced by the vendor'
  const p = formatSAR(withMargin(item.vendorCost))
  const per: Record<PriceUnit, string> = { booking: '', hour: ' an hour', person: ' per person', item: ' each', day: ' a day' }
  return `${p}${per[item.unit]}`
}

/** A line's label: "Saudi coffee and dates · 60 people", "Chairs, set of 10 × 3", "Cleaning". */
export function itemLineLabel(item: CatalogueItem, qty: number): string {
  const q = qtyLabel(item.unit, qty)
  if (!q) return item.name
  return item.unit === 'item' ? `${item.name} ${q}` : `${item.name} · ${q}`
}

/** The quantity an item starts on when the renter adds it. */
export function defaultQty(item: CatalogueItem, ctx: { unit: BookingUnit; quantity: number; guests: number | null }): number {
  const cap = (n: number) => Math.max(item.minQty ?? 1, Math.min(item.maxQty ?? n, n))
  if (item.unit === 'hour') return addOnHours(ctx.unit, ctx.quantity)
  if (item.unit === 'person') return cap(ctx.guests ?? 20)
  if (item.unit === 'day') return bookingDays(ctx.unit, ctx.quantity)
  if (item.unit === 'item') return cap(item.minQty ?? 1)
  return 1
}

/** The legacy add-on ids as item lines (see BookingInput.addOnIds). */
export function legacyItems(addOnIds: readonly string[], unit: BookingUnit, quantity: number, catalogue: CatalogueItem[] = CATALOGUE): ItemLine[] {
  return addOnIds
    .map((id) => catalogue.find((i) => i.id === id))
    .filter((i): i is CatalogueItem => Boolean(i))
    .map((i) => ({ itemId: i.id, qty: i.unit === 'hour' ? addOnHours(unit, quantity) : 1 }))
}

/** Price lines for the picks in each choice group (included picks and extra picks). */
export function choiceLines(choices: Choices | undefined, guests: number | null | undefined): PriceLine[] {
  const lines: PriceLine[] = []
  for (const [id, picks] of Object.entries(choices ?? {}) as [ChoiceGroupId, string[] | undefined][]) {
    const g = CHOICE_GROUPS[id]
    const n = picks?.length ?? 0
    if (!g || n === 0) continue
    const vendorId = g.options.find((o) => o.id === picks![0])?.vendorId
    // Name what was picked (BK-G, P1-4): "Team experience · Coffee roasting class".
    const names = picks!.map((p) => g.options.find((o) => o.id === p)?.label ?? p)
    const included = g.pickMin > 0 && g.includedPrice > 0 ? Math.min(n, g.pickMin) : 0
    if (included > 0) {
      const people = Math.max(1, guests ?? 1)
      const cost = g.includedUnit === 'person' ? g.includedPrice * people : g.includedPrice
      lines.push({
        id: `group:${id}`,
        label: `${g.label} · ${names.slice(0, included).join(', ')}`,
        detail: g.includedUnit === 'person' ? qtyLabel('person', people) : undefined,
        amount: withMargin(cost),
        vendorId,
        vendorCost: cost,
        unit: g.includedUnit,
        qty: g.includedUnit === 'person' ? people : 1,
      })
    }
    const extras = Math.max(0, n - g.pickMin)
    if (extras > 0 && g.extraPickPrice > 0) {
      const cost = extras * g.extraPickPrice
      const extraNames = names.slice(n - extras).join(', ')
      lines.push({
        id: `extra:${id}`,
        label: included > 0 ? `Extra · ${extraNames}` : `${g.label} · ${extraNames}`,
        detail: included > 0 ? `${g.label} · ${plural(extras, 'extra pick')}` : undefined,
        amount: withMargin(cost),
        vendorId,
        vendorCost: cost,
        unit: 'item',
        qty: extras,
      })
    }
  }
  return lines
}

/** Returns null when the booking is valid. Call this from the UI before `priceBooking`. */
export function validateBooking(space: Space, unit: BookingUnit, quantity: number): BookingProblem | null {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { kind: 'invalid-quantity', message: `Choose at least 1 ${unit}.` }
  }
  if (unit === 'hour' && quantity < space.minHours) {
    return {
      kind: 'below-minimum',
      minHours: space.minHours,
      message: `${space.name} has a ${space.minHours}-hour minimum.`,
    }
  }
  return null
}

/** Prices a valid booking. Throws only on programmer error (call `validateBooking` first). */
export function priceBooking({ space, unit, quantity, addOnIds = [], items = [], choices, guests, track = 'personal', catalogue = CATALOGUE, offPeakHours = 0 }: BookingInput): PriceBreakdown {
  const problem = validateBooking(space, unit, quantity)
  if (problem) throw new Error(problem.message)

  const offPeak = unit === 'hour' && space.offPeak ? Math.min(quantity, Math.max(0, offPeakHours)) : 0
  const spaceAmount =
    unit === 'hour'
      ? round(space.pricePerHour * (quantity - offPeak) + (space.offPeak?.pricePerHour ?? space.pricePerHour) * offPeak)
      : round(space.pricePerDay * quantity)
  const spaceLine: PriceLine = { id: 'space', label: `${space.name} · ${plural(quantity, unit)}${offPeak > 0 ? `, ${offPeak} off-peak` : ''}`, amount: spaceAmount }

  const all = [...legacyItems(addOnIds, unit, quantity, catalogue), ...items.filter((l) => !addOnIds.includes(l.itemId))]
  const itemLines: PriceLine[] = []
  const quoteLines: PriceLine[] = []
  for (const l of all) {
    const item = catalogue.find((i) => i.id === l.itemId)
    if (!item || !(l.qty > 0)) continue
    const cost = itemVendorCost(item, l.qty)
    const line: PriceLine = { id: item.id, label: itemLineLabel(item, l.qty), amount: cost === null ? 0 : withMargin(cost), vendorId: item.vendorId, vendorCost: cost, unit: item.unit, qty: l.qty }
    if (cost === null) quoteLines.push({ ...line, label: `${line.label} · priced by the vendor` })
    else itemLines.push(line)
  }
  const addOnLines = [...itemLines, ...choiceLines(choices, guests)]
  const addOnTotal = addOnLines.reduce((sum, l) => sum + l.amount, 0)
  const addOnVendorTotal = addOnLines.reduce((sum, l) => sum + (l.vendorCost ?? 0), 0)

  const subtotal = round(spaceAmount + addOnTotal)
  // Fee and commission round to the halala (Financial Brief p. 1: SAR 1,650 → fee 82.50, owner 1,485.00).
  const serviceFee = round(spaceAmount * RENTER_SERVICE_FEE_RATE)
  const vat = VAT_REGISTERED ? round(serviceFee * VAT_RATE) : 0
  const depositHold = DEPOSIT_HOLD[track]
  const commission = round(spaceAmount * COMMISSION_RATE)

  return {
    spaceLine,
    addOnLines,
    quoteLines,
    request: quoteLines.length > 0,
    subtotal,
    serviceFee,
    vat,
    total: round(subtotal + serviceFee + vat),
    depositHold,
    ownerPayout: round(spaceAmount - commission),
    commission,
    // Margin = what the renter pays for add-ons minus what vendors get, so the books balance to the halala.
    platformRevenue: round(commission + serviceFee + addOnTotal - addOnVendorTotal),
  }
}

/** True when booking the whole day costs less than the hours asked for. Used to nudge renters. */
export function dayRateIsCheaper(space: Space, hours: number): boolean {
  return space.pricePerDay < space.pricePerHour * hours
}

/** "SAR 3,200" for whole riyals, "SAR 1,234.50" otherwise (never "1,234.5"). */
export const formatSAR = (n: number) => {
  const digits = Number.isInteger(round(n)) ? 0 : 2
  return `SAR ${round(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
}
