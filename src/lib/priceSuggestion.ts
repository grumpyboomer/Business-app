import {
  BUSY_MONTHS,
  DAY_RATE_HOURS,
  MIN_SUGGESTED_HOURLY,
  PEAK_UPLIFT,
  SEASON_FACTOR,
  SPACE_TYPE_LABEL,
  type City,
  type SpaceType,
} from '../config/business'
import { SPACES } from '../data/spaces'
import type { Space } from '../data/types'
import { formatSAR } from './pricing'

/**
 * Price suggestions for owners (AI feature, alpha version): a transparent rule-based
 * estimate, no model. Similar example spaces set a base rate per m² per hour, the season
 * moves it up or down, and the result is rounded to friendly numbers. Every factor is a
 * TEST value in config/business.ts, and the reasons say exactly what was used.
 */

export interface PriceInput {
  type: SpaceType
  city: City
  sizeSqm: number
}

/** Which sample spaces the base rate came from, most specific first. */
export type ComparableBasis = 'type-and-city' | 'type' | 'city' | 'all'

export interface PriceSuggestion {
  hourly: number
  daily: number
  /** Suggested hourly rate for Thursday to Saturday evenings. */
  peakHourly: number
  /** Median SAR per m² per hour of the comparables, before the season. */
  basePerSqmHour: number
  season: 'busy' | 'quiet'
  comparables: Space[]
  basis: ComparableBasis
  /** Plain sentences for the owner, in the order the price was worked out. */
  reasons: string[]
}

/** Fewer similar spaces than this and we widen the search. */
const MIN_COMPARABLES = 2
const MONTH_NAME = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const perSqmHour = (s: Pick<Space, 'pricePerHour' | 'sizeSqm'>) => s.pricePerHour / s.sizeSqm

/** Rounds to the nearest `step` (friendly numbers: SAR 380, not SAR 377.42). */
export const roundTo = (n: number, step: number) => Math.round(n / step) * step

export function median(values: number[]): number {
  if (values.length === 0) throw new Error('median of nothing')
  const v = [...values].sort((a, b) => a - b)
  const mid = Math.floor(v.length / 2)
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2
}

/** Same type in the same city; if too few, same type; then same city; then every sample space. */
export function findComparables(input: PriceInput, spaces: Space[] = SPACES): { comparables: Space[]; basis: ComparableBasis } {
  const steps: [ComparableBasis, (s: Space) => boolean][] = [
    ['type-and-city', (s) => s.type === input.type && s.city === input.city],
    ['type', (s) => s.type === input.type],
    ['city', (s) => s.city === input.city],
  ]
  for (const [basis, keep] of steps) {
    const found = spaces.filter(keep)
    if (found.length >= MIN_COMPARABLES) return { comparables: found, basis }
  }
  return { comparables: spaces, basis: 'all' }
}

/** Suggested hourly, daily and peak rates for a space, in SAR, for a month (1–12). */
export function suggestPrice(input: PriceInput, month: number, spaces: Space[] = SPACES): PriceSuggestion {
  if (!(input.sizeSqm > 0)) throw new Error('Size must be more than 0 m²')
  const { comparables, basis } = findComparables(input, spaces)
  const basePerSqmHour = median(comparables.map(perSqmHour))
  const season = BUSY_MONTHS.includes(month) ? 'busy' : 'quiet'
  const factor = SEASON_FACTOR[season]

  const hourly = Math.max(MIN_SUGGESTED_HOURLY, roundTo(basePerSqmHour * input.sizeSqm * factor, 10))
  const daily = roundTo(hourly * DAY_RATE_HOURS, 100)
  const peakHourly = roundTo(hourly * (1 + PEAK_UPLIFT), 10)

  const typeLabel = SPACE_TYPE_LABEL[input.type].toLowerCase()
  const similar =
    basis === 'type-and-city'
      ? `${comparables.length} ${typeLabel} spaces in ${input.city}`
      : basis === 'type'
        ? `${comparables.length} ${typeLabel} spaces in the Eastern Province`
        : basis === 'city'
          ? `${comparables.length} spaces in ${input.city} (no similar ${typeLabel} yet)`
          : `all ${comparables.length} listed spaces`
  const pct = Math.round(Math.abs(factor - 1) * 100)

  const reasons = [
    `Similar spaces: ${similar} charge a median of ${formatSAR(Math.round(basePerSqmHour * 100) / 100)} per m² per hour. For ${input.sizeSqm} m² that is about ${formatSAR(roundTo(basePerSqmHour * input.sizeSqm, 10))} an hour.`,
    season === 'busy'
      ? `Season: ${MONTH_NAME[month - 1]} is in the busy season (October to April, when the weather is cooler), so ${pct}% more.`
      : `Season: ${MONTH_NAME[month - 1]} is in the quiet summer months, so ${pct}% less to stay booked.`,
    `Demand: Thursday to Saturday evenings book fastest, so ${formatSAR(peakHourly)} an hour then (+${Math.round(PEAK_UPLIFT * 100)}%).`,
    `Full day: about ${DAY_RATE_HOURS} hours at the hourly rate, ${formatSAR(daily)}.`,
  ]
  if (hourly === MIN_SUGGESTED_HOURLY) reasons.push(`Floor: we don't suggest less than ${formatSAR(MIN_SUGGESTED_HOURLY)} an hour.`)

  return { hourly, daily, peakHourly, basePerSqmHour, season, comparables, basis, reasons }
}

// --- Example demand curve (iPhone owner screen, DECISION-BRIEF §3 "(Owner) AI price") ---------
//
// The owner drags a price along an EXAMPLE demand curve: how many hours a month a space like
// this might be booked at each hourly price. It is a rule-based illustration, not a forecast:
// a logistic curve whose midpoint is placed so the example monthly payout peaks exactly at the
// suggested price. That makes the "Suggested" mark the honest top of the earnings curve.

/** How fast example demand falls as the price rises (logistic steepness). */
export const DEMAND_STEEPNESS = 4
/**
 * Example booked hours a month for a well-priced space, by season. Financial Brief p. 2: about 2.0 bookings
 * a space a month × 5 h ≈ 10 h at the suggested price (0.75 of the base), and × 0.70 in the quiet months.
 */
export const DEMAND_BASE_HOURS = { busy: 13, quiet: 8 } as const
/** The curve runs from half to 1.8 times the suggested hourly price. */
export const DEMAND_RANGE = { from: 0.5, to: 1.8, step: 10 } as const

/** The relative price where the logistic is at its midpoint; puts the payout peak at r = 1. */
const DEMAND_MIDPOINT = 1 + Math.log(DEMAND_STEEPNESS - 1) / DEMAND_STEEPNESS

export type DemandBand = 'high' | 'steady' | 'low'

export interface DemandPoint {
  /** SAR per hour. */
  price: number
  /** Example booked hours a month at that price. */
  hours: number
  /** Example monthly payout to the owner after commission. */
  payout: number
}

export interface DemandCurveData {
  suggested: number
  min: number
  max: number
  step: number
  season: 'busy' | 'quiet'
  points: DemandPoint[]
}

/** Example booked hours a month at `price` when `suggested` is the AI suggestion. */
export function bookedHoursAt(price: number, suggested: number, season: 'busy' | 'quiet'): number {
  if (!(suggested > 0)) throw new Error('Suggested price must be more than 0')
  const r = price / suggested
  return DEMAND_BASE_HOURS[season] / (1 + Math.exp(DEMAND_STEEPNESS * (r - DEMAND_MIDPOINT)))
}

/** Example monthly payout at a price: price × booked hours, minus the commission. */
export function monthlyPayoutAt(price: number, suggested: number, season: 'busy' | 'quiet', commissionRate: number): number {
  return Math.round(price * bookedHoursAt(price, suggested, season) * (1 - commissionRate))
}

/** Price limits of the curve, on the friendly SAR 10 grid. */
export function demandRange(suggested: number): { min: number; max: number; step: number } {
  const step = DEMAND_RANGE.step
  return {
    min: Math.max(step, roundTo(suggested * DEMAND_RANGE.from, step)),
    max: roundTo(suggested * DEMAND_RANGE.to, step),
    step,
  }
}

/** Keeps a price on the curve's grid and inside its limits. */
export function clampToCurve(price: number, suggested: number): number {
  const { min, max, step } = demandRange(suggested)
  return Math.min(max, Math.max(min, roundTo(price, step)))
}

/** Every grid point of the example curve, cheapest first. */
export function demandCurve(suggested: number, season: 'busy' | 'quiet', commissionRate: number): DemandCurveData {
  const { min, max, step } = demandRange(suggested)
  const points: DemandPoint[] = []
  for (let price = min; price <= max; price += step) {
    points.push({ price, hours: bookedHoursAt(price, suggested, season), payout: monthlyPayoutAt(price, suggested, season, commissionRate) })
  }
  return { suggested, min, max, step, season, points }
}

/** Plain demand band for a price: well below the suggestion books fast, well above books slowly. */
export function demandBand(price: number, suggested: number): DemandBand {
  const r = price / suggested
  if (r < 0.9) return 'high'
  if (r <= 1.15) return 'steady'
  return 'low'
}
