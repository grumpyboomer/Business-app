import type { AmenityTagId, Space } from '../data/types'
import { AMENITY_EMOJI } from './emoji'

/**
 * Structured amenity tags (IDEAS feature 5, 5 Dec 2026): what renters ask first, written as facts
 * instead of free text. Prayer space stays with the Saudi event needs (`saudiNeeds`).
 */
export const AMENITY_LABEL: Record<AmenityTagId, string> = {
  wifi: 'Wi-Fi',
  screen: 'Screen',
  sound: 'Sound system',
  whiteboard: 'Whiteboard',
  kitchen: 'Kitchen',
  parking: 'Parking',
  lift: 'Lift',
  'step-free': 'Step-free entry',
  'family-section': 'Family section',
  outdoor: 'Outdoor area',
  soundproofed: 'Soundproofed',
  'no-smoking': 'No smoking',
  'smoking-area': 'Smoking area outside',
}

/** Emoji beside a tag's label (lib/emoji.ts); none for the tags without a fitting one. */
export const AMENITY_TAG_EMOJI: Partial<Record<AmenityTagId, string>> = {
  wifi: AMENITY_EMOJI.wifi,
  screen: AMENITY_EMOJI.screen,
  sound: AMENITY_EMOJI.sound,
  kitchen: AMENITY_EMOJI.kitchen,
  parking: AMENITY_EMOJI.parking,
  lift: AMENITY_EMOJI.lift,
  'step-free': AMENITY_EMOJI.accessible,
  'family-section': AMENITY_EMOJI.family,
  outdoor: AMENITY_EMOJI.outdoor,
}

export const hasAmenity = (space: Pick<Space, 'amenityTags'>, id: AmenityTagId) => Boolean(space.amenityTags?.some((t) => t.id === id))

/** Tags in display order, with their label, detail and emoji. */
export function amenityTagsOf(space: Pick<Space, 'amenityTags'>) {
  return (space.amenityTags ?? []).map((t) => ({ id: t.id, label: AMENITY_LABEL[t.id], detail: t.detail, emoji: AMENITY_TAG_EMOJI[t.id] }))
}

/** "Private" or "Shared" for the tag on the space page and in Book. */
export const PRIVACY_LABEL = { private: 'Private', shared: 'Shared' } as const
