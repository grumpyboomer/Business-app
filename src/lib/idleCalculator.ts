import { COMMISSION_RATE, MIN_RENTAL_HOURS, type SpaceType } from '../config/business'
import { SPACES } from '../data/spaces'
import type { Space } from '../data/types'
import { median, roundTo } from './priceSuggestion'

/**
 * Idle Hours calculator (Pello comparison port 1, 6 Dec 2026): what a space's idle hours could earn
 * in a month, after Masa7a's commission. A plain multiplication with the owner's own numbers, no
 * model: idle hours a week × weeks in a month × the share renters book × the hourly price, minus the
 * commission (Financial Brief: 10% of the venue price, amounts exclude VAT, so there is no VAT line).
 */

/** 52 weeks over 12 months. */
export const WEEKS_PER_MONTH = 52 / 12

/** How much of the idle time renters might book: the owner picks one (a guide, not a forecast). */
export const BOOKED_SHARES = [
  { id: 'some', label: 'Some', share: 0.25 },
  { id: 'half', label: 'Half', share: 0.5 },
  { id: 'most', label: 'Most', share: 0.75 },
] as const
export type BookedShareId = (typeof BOOKED_SHARES)[number]['id']

/** The space kinds the calculator offers: the launch supply (spaces that already hold a licence). */
export const IDLE_SPACE_TYPES: readonly SpaceType[] = ['cafe', 'shop', 'office', 'warehouse', 'rooftop', 'studio']

export interface IdleInput {
  idleHoursPerWeek: number
  pricePerHour: number
  /** 0–1 */
  bookedShare: number
}

export interface IdleEarnings {
  /** Hours renters book in a month, whole hours. */
  bookedHours: number
  /** About how many bookings that is, at the platform minimum length. */
  bookings: number
  /** What renters pay for the space (before Masa7a's commission). */
  gross: number
  commission: number
  /** What reaches the owner. */
  net: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** A month of idle hours, booked and paid, after the commission. Negative or missing inputs count as 0. */
export function idleEarnings(input: IdleInput, commissionRate: number = COMMISSION_RATE): IdleEarnings {
  const hours = Math.max(0, input.idleHoursPerWeek || 0)
  const price = Math.max(0, input.pricePerHour || 0)
  const share = Math.min(1, Math.max(0, input.bookedShare || 0))
  const bookedHours = Math.round(hours * WEEKS_PER_MONTH * share)
  const gross = bookedHours * price
  const commission = round2(gross * commissionRate)
  return { bookedHours, bookings: Math.floor(bookedHours / MIN_RENTAL_HOURS), gross, commission, net: round2(gross - commission) }
}

/** The usual hourly price of listed spaces of this kind (median, to SAR 10); all spaces when none match. */
export function typicalHourly(type: SpaceType, spaces: Space[] = SPACES): number {
  const same = spaces.filter((s) => s.type === type).map((s) => s.pricePerHour)
  return roundTo(median(same.length ? same : spaces.map((s) => s.pricePerHour)), 10)
}
