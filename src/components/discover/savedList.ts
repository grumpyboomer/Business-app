/**
 * Small helpers for the renter's Saved list and the owner profile (benchmark R6).
 */

/** A space just removed from Saved: where it was in the shown list, for the inline Undo row. */
export interface RemovedRow {
  id: string
  name: string
  /** Its index in the list as it was shown (newest first). */
  at: number
}

export type SavedRow<T> = { kind: 'space'; space: T } | { kind: 'removed'; removed: RemovedRow }

/** The shown rows: the saved spaces with the "Removed {name} · Undo" row back in its old place. */
export function withRemovedRow<T extends { id: string }>(spaces: readonly T[], removed: RemovedRow | null): SavedRow<T>[] {
  const rows: SavedRow<T>[] = spaces.filter((s) => s.id !== removed?.id).map((space) => ({ kind: 'space', space }))
  if (removed) rows.splice(Math.min(Math.max(0, removed.at), rows.length), 0, { kind: 'removed', removed })
  return rows
}

/** How long the inline Undo row stays. */
export const UNDO_MS = 5000

/** "Usually replies within 2 hours" → "< 2 h" for a stat tile; the full sentence stays below it. */
export function replyShort(responds: string): string {
  const n = /within (\d+) hours?/i.exec(responds)
  if (n) return `< ${n[1]} h`
  if (/within an hour/i.test(responds)) return '< 1 h'
  if (/few hours/i.test(responds)) return 'Hours'
  if (/minutes?/i.test(responds)) return 'Minutes'
  return 'Same day'
}
