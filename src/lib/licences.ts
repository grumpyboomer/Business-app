import type { Space } from '../data/types'

/**
 * Space licences (legal check: "Only licensed spaces"). A space needs a valid municipal licence
 * and Civil Defense approval before it can be listed, matched or booked. "Permit-ready" in the
 * brandbook means exactly this: we have verified the space's own licences.
 */

export const isLicensed = (space: Pick<Space, 'licences'>) => space.licences.municipal && space.licences.civilDefense

/** The chips a listing shows: each licence, checked or still being checked. */
export function licenceChips(space: Pick<Space, 'licences'>): { label: string; ok: boolean }[] {
  return [
    { label: space.licences.municipal ? 'Municipal licence ✓' : 'Municipal licence: being checked', ok: space.licences.municipal },
    { label: space.licences.civilDefense ? 'Civil Defense ✓' : 'Civil Defense: being checked', ok: space.licences.civilDefense },
  ]
}
