import { exploreCategory, type ExploreCategoryId } from '../config/exploreCategories'
import { spaceSuitsEvent } from '../config/occasions'
import type { EventType } from '../config/business'
import type { Space } from '../data/types'
import { isLicensed } from './licences'
import type { Criterion } from './match'

/**
 * Filters shared by the Explore list and the Explore map (spec AC17–AC18, AC27), and the pin
 * state each space shows on the map (AC6–AC8). Pure, so it is tested without a map.
 */

export type Setting = 'any' | 'indoor' | 'outdoor'

export interface ExploreFilters {
  /** The top category chip on Explore (🎉 Events, 🙂 Personal, 🎬 Production): config/exploreCategories.ts. */
  category: ExploreCategoryId | null
  event: EventType | null
  /** At least this many guests. */
  guests: number | null
  /** At most this price per hour (SAR). */
  maxPrice: number | null
  setting: Setting
  freeToday: boolean
  /** Only with a brief: hide spaces meeting fewer than 3 of the checks the brief asked about. */
  goodFits: boolean
}

export const NO_FILTERS: ExploreFilters = { category: null, event: null, guests: null, maxPrice: null, setting: 'any', freeToday: false, goodFits: false }

export const GUEST_STEPS = [20, 50, 100] as const
export const PRICE_STEPS = [200, 350, 500] as const

/** How many filters are on, for the "Filters · 2" badge. `goodFits` only counts with a brief. */
export function activeFilterCount(f: ExploreFilters, hasBrief = false): number {
  return [f.category !== null && f.event === null, f.event !== null, f.guests !== null, f.maxPrice !== null, f.setting !== 'any', f.freeToday, hasBrief && f.goodFits].filter(Boolean).length
}

/** Checks met out of those the brief asked about. */
export function fitOf(criteria: Criterion[]): { met: number; asked: number } {
  const asked = criteria.filter((c) => c.met !== null)
  return { met: asked.filter((c) => c.met).length, asked: asked.length }
}

/** A good fit meets at least 3 of the asked checks (or all of them when fewer than 3 were asked). */
export const isGoodFit = (criteria: Criterion[]) => {
  const { met, asked } = fitOf(criteria)
  return asked === 0 || met >= Math.min(3, asked)
}

/**
 * Does the space pass the filters? `fits` holds each space's match checks when a brief exists.
 * Spaces still waiting on their licence pass every filter except "Available today" and
 * "Good fits only": they show as "Soon" pins and cannot be booked.
 */
export function passesFilters(space: Space, f: ExploreFilters, fits?: Record<string, Criterion[]>): boolean {
  if (f.category && !spaceInCategory(space, f.category)) return false
  if (f.event && !spaceSuitsEvent(space.bestFor, f.event)) return false
  if (f.guests !== null && space.capacity < f.guests) return false
  if (f.maxPrice !== null && space.pricePerHour > f.maxPrice) return false
  if (f.setting === 'indoor' && !space.indoor) return false
  if (f.setting === 'outdoor' && space.indoor && !space.alsoOutdoor) return false
  if (f.freeToday && (!space.freeToday || !isLicensed(space))) return false
  if (f.goodFits && fits) {
    if (!isLicensed(space)) return false
    const c = fits[space.id]
    if (c && !isGoodFit(c)) return false
  }
  return true
}

export type PinKind = 'default' | 'selected' | 'viewed' | 'soon'

export interface PinState {
  kind: PinKind
  saved: boolean
  /** "fits 3 of 4" when a brief exists. */
  fit: { met: number; asked: number } | null
}

export function pinState(space: Space, o: { selectedId: string | null; viewedIds: readonly string[]; savedIds: readonly string[]; fits?: Record<string, Criterion[]> }): PinState {
  const soon = !isLicensed(space)
  const kind: PinKind = o.selectedId === space.id ? 'selected' : soon ? 'soon' : o.viewedIds.includes(space.id) ? 'viewed' : 'default'
  const c = !soon && o.fits ? o.fits[space.id] : undefined
  return { kind, saved: o.savedIds.includes(space.id), fit: c ? fitOf(c) : null }
}

/** "The Rakah Warehouse, SAR 450 an hour, Al Rakah, saved, fits 3 of 4" (AC7). */
export function pinLabel(space: Space, s: PinState, price: string): string {
  const parts = [space.name]
  if (s.kind === 'soon') parts.push(space.district, 'coming soon: licence being checked')
  else parts.push(`${price} an hour`, space.district)
  if (s.saved) parts.push('saved')
  if (s.kind === 'viewed') parts.push('viewed')
  if (s.fit && s.fit.asked) parts.push(`fits ${s.fit.met} of ${s.fit.asked}`)
  return parts.join(', ')
}

// ---------- Categories (Explore top chips, 6 Dec; config/exploreCategories.ts) ----------

/** True when the space suits any occasion on the door's list. */
export const spaceInCategory = (space: Pick<Space, 'bestFor'>, id: ExploreCategoryId): boolean =>
  exploreCategory(id).items.some((i) => spaceSuitsEvent(space.bestFor, i.event))

/** The door's sub-chips, in config order, keeping only those some space suits (no empty lists). */
export function subChipsFor(id: ExploreCategoryId, spaces: readonly Pick<Space, 'bestFor'>[]): { event: EventType; label: string }[] {
  return exploreCategory(id).items.filter((i) => spaces.some((s) => spaceSuitsEvent(s.bestFor, i.event)))
}