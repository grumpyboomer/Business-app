import type { Gender } from '../components/Avatar'

/** A made-up space owner for the demo (scripts/space-owners). */
export interface Owner {
  id: string
  name: string
  gender: Gender
  /** Year they started hosting on Masa7a. */
  since: number
  bio: string
  responds: string
  spaceIds: string[]
}
