import { COMING_LATER_EVENTS, type EventType } from '../config/business'
import type { AngleNumber, Space, SpaceAngle } from '../data/types'

/**
 * Paths and choices for the prepared example images (AI-generated concept images, never
 * photos of a real place). Paths are relative because the build uses base './'.
 *   empty photo   → public/spaces/<id>/empty-<n>.jpg
 *   event preview → public/previews/<id>-<event>-<n>.jpg
 */

export const emptyPhotoPath = (space: Space, n: AngleNumber) => `./spaces/${space.id}/empty-${n}.jpg`
export const previewPath = (space: Space, event: EventType | null, n: AngleNumber) =>
  `./previews/${space.id}-${event ?? '<event>'}-${n}.jpg`

/** "a birthday party", "an engagement". */
export const withArticle = (label: string) => `${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label}`

export const hasPhotos =(space: Space) => space.photos.length > 0
export const getAngle = (space: Space, n: AngleNumber): SpaceAngle | undefined => space.photos.find((a) => a.n === n)

/** Events this space has a concept preview for, in angle order (each listed once). */
export function previewEvents(space: Space): EventType[] {
  const events: EventType[] = []
  for (const a of space.photos) {
    for (const e of Object.keys(a.previews) as EventType[]) {
      // "Coming later" events (pool day, weddings) are not offered, so their previews are not shown.
      if (!events.includes(e) && !COMING_LATER_EVENTS.includes(e)) events.push(e)
    }
  }
  return events
}

/** The event to preview: the one asked for if this space has a preview of it, otherwise the first it has. */
export function previewEventFor(space: Space, wanted: EventType | null | undefined): EventType | null {
  const events = previewEvents(space)
  return wanted && events.includes(wanted) ? wanted : (events[0] ?? null)
}

/** First angle with a preview for the event, preferring `preferred` when it has one. */
export function angleWithPreview(space: Space, event: EventType | null, preferred: AngleNumber): AngleNumber | null {
  const angles = event ? space.photos.filter((a) => a.previews[event]) : []
  if (angles.some((a) => a.n === preferred)) return preferred
  return angles[0]?.n ?? null
}

/**
 * What Home, the Matches slider and the space page hero lead with: an angle and the event its
 * preview shows. The hero angle when it has a preview for the event, else the first angle that does.
 */
export function heroShot(space: Space, wanted: EventType | null | undefined): { angle: AngleNumber; event: EventType | null } {
  const hero = space.heroAngle ?? 1
  const event = hasPhotos(space) ? previewEventFor(space, wanted) : (wanted ?? null)
  return { angle: angleWithPreview(space, event, hero) ?? hero, event }
}
