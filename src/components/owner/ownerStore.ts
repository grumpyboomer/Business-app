import { useCallback, useEffect, useState } from 'react'
import { CITIES, EVENT_TYPES, SPACE_TYPES, type City, type EventType, type SpaceType } from '../../config/business'

/**
 * Small per-tab memory for owner screens (request answers, bookable hours, verify progress).
 * Kept in sessionStorage under the owner track's own keys, so the shared journey state stays
 * unchanged. Nothing leaves the device.
 */
const PREFIX = 'masa7a-owner-'

export const OWNER_KEYS = {
  requests: 'requests',
  hours: 'hours',
  /** Bookable hours of the host's listed space (Spaces → manage → availability). */
  hostHours: 'host-hours',
  verify: 'verify',
  /** Half-done "List your space" answers (WP-1). Stored as `masa7a-owner-list-draft`. */
  listDraft: 'list-draft',
  /** Dates a decline closed on the host's calendar, by request id, so Undo can reopen them. */
  declineClosed: 'decline-closed',
  /** Bookings whose access details the owner already sent from Today (by request id). */
  accessSent: 'access-sent',
} as const

function read<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(PREFIX + key)
    return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback
  } catch {
    return fallback
  }
}

/** useState that survives a refresh or a tab switch for the rest of the visit. Objects only. */
export function useOwnerMemory<T extends object>(key: string, fallback: T): [T, (patch: Partial<T> | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => read(key, fallback))
  useEffect(() => {
    try {
      sessionStorage.setItem(PREFIX + key, JSON.stringify(value))
    } catch {
      // Storage blocked (private mode): the screen still works, it just forgets on refresh.
    }
  }, [key, value])
  const update = useCallback(
    (patch: Partial<T> | ((prev: T) => T)) => setValue((prev) => (typeof patch === 'function' ? patch(prev) : { ...prev, ...patch })),
    [],
  )
  return [value, update]
}

/** Forgets one owner memory (e.g. request answers when the listing goes live again). */
export function clearOwnerMemory(key: string): void {
  try {
    sessionStorage.removeItem(PREFIX + key)
  } catch {
    // ignore
  }
}

export type RequestStatus = 'new' | 'accepted' | 'declined'

/** Bookable hours, 'HH:MM' 24 h. Bookings end by midnight (no overnight stays). */
export interface BookableHours {
  from: string
  to: string
}
export const DEFAULT_HOURS: BookableHours = { from: '09:00', to: '23:00' }

// ---------------------------------------------------------------------------
// "List your space" draft (WP-1): every answer is kept as the owner goes, so the nav-bar Back,
// a tab switch or a refresh never throws the answers away. Consent is never kept: the owner
// ticks it again before sending. Photos are not kept either (their previews die with the
// screen); only "the concept photos were added" is, so they can be put back.
// ---------------------------------------------------------------------------

/** Questions in the listing flow (ListSpace). */
export const LIST_STEPS = 6

export interface ListDraft {
  /** 0-based question the owner was on. */
  step: number
  name: string
  type: SpaceType | null
  city: City | null
  district: string
  size: number
  capacity: number
  availableFor: EventType[]
  /** The AI concept photos were added (they are re-added on resume). */
  samplePhotos: boolean
}

const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : fallback)
const str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 120) : '')

/**
 * A stored draft, checked field by field. Anything that does not parse (an older shape, a
 * hand-edited value) is dropped: the result is null and the flow starts fresh.
 */
export function parseListDraft(raw: string | null): ListDraft | null {
  if (!raw) return null
  try {
    const v: unknown = JSON.parse(raw)
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null
    const o = v as Record<string, unknown>
    if (typeof o.step !== 'number') return null
    const type = (SPACE_TYPES as readonly string[]).includes(o.type as string) ? (o.type as SpaceType) : null
    const city = (CITIES as readonly string[]).includes(o.city as string) ? (o.city as City) : null
    const availableFor = Array.isArray(o.availableFor)
      ? [...new Set(o.availableFor.filter((e): e is EventType => (EVENT_TYPES as readonly string[]).includes(e as string)))]
      : []
    return {
      step: Math.min(Math.max(0, Math.round(o.step)), LIST_STEPS - 1),
      name: str(o.name),
      type,
      city,
      district: str(o.district),
      size: num(o.size, 300),
      capacity: num(o.capacity, 80),
      availableFor,
      samplePhotos: o.samplePhotos === true,
    }
  } catch {
    return null
  }
}

/** The owner's saved draft, or null when there is none. */
export function loadListDraft(): ListDraft | null {
  try {
    return parseListDraft(sessionStorage.getItem(PREFIX + OWNER_KEYS.listDraft))
  } catch {
    return null
  }
}

export function saveListDraft(draft: ListDraft): void {
  try {
    sessionStorage.setItem(PREFIX + OWNER_KEYS.listDraft, JSON.stringify(draft))
  } catch {
    // Storage blocked: the flow still works, it just forgets on refresh.
  }
}

export function clearListDraft(): void {
  clearOwnerMemory(OWNER_KEYS.listDraft)
}

/** Demo analytics (spec §8): console only, in development. Nothing leaves the phone. */
export function ownerTrack(event: string, props: Record<string, unknown> = {}): void {
  if (import.meta.env.DEV) console.info(`[owner] ${event}`, props)
}

/** True once an owner memory has been written in this visit (e.g. the hours screen was opened). */
export function hasOwnerMemory(key: string): boolean {
  try {
    return sessionStorage.getItem(PREFIX + key) !== null
  } catch {
    return false
  }
}

/** Where a space being listed has got to: steps 1–4 (list → price → hours → verify). */
export interface ListingProgress {
  /** 1 List, 2 Price, 3 Availability, 4 Verify. */
  step: 1 | 2 | 3 | 4
  /** Where Continue goes. */
  to: string
  /** "Question 3 of 6" while still in step 1. */
  question?: number
}

/**
 * Derives the step from what is saved, so Today and Spaces agree: a half-done draft is step 1
 * (at its question); a sent listing without a price is step 2; with a price but hours never
 * opened is step 3; otherwise step 4 (verify). Null when nothing is in progress.
 */
export function listingProgress(input: { draft: ListDraft | null; listing: { pricePerHour: number | null } | null; live: boolean; hoursSaved: boolean }): ListingProgress | null {
  if (input.draft) return { step: 1, to: '/owner/list', question: input.draft.step + 1 }
  if (!input.listing || input.live) return null
  if (!input.listing.pricePerHour) return { step: 2, to: '/owner/price' }
  if (!input.hoursSaved) return { step: 3, to: '/owner/availability' }
  return { step: 4, to: '/owner/verify' }
}
