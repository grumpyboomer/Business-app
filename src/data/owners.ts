import { OWNERS, SPACE_OWNER } from './owners.generated'
import type { Owner } from './ownerTypes'

export type { Owner }

export function ownerById(id: string): Owner | undefined {
  return OWNERS.find((o) => o.id === id)
}

export function ownerOfSpace(spaceId: string): Owner | undefined {
  const id = SPACE_OWNER[spaceId]
  return id ? ownerById(id) : undefined
}

/** "Majed Al-Qahtani" → "Majed". */
export const firstName = (o: Owner) => o.name.split(' ')[0]
