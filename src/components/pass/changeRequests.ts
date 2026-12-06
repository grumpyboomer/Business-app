import { useCallback } from 'react'
import { useSessionState } from '../booking/useSessionState'

/**
 * Change requests the renter sent to a host (BK-D, P1-1). Demo only: kept on this device in
 * sessionStorage under `masa7a-renter-changes` (the `masa7a-renter-` prefix the Demo reset clears).
 * The booking itself never changes until the host answers.
 */
export const CHANGES_KEY = 'masa7a-renter-changes'

export interface ChangeRequest {
  ref: string
  /** 'YYYY-MM-DD' */
  newDate: string
  /** 'HH:MM' */
  newStart: string
  hours: number
  /** ISO timestamp. */
  requestedAt: string
}

/** The pending change for each booking (at most one per booking). */
export function useChangeRequests() {
  const [changes, setChanges] = useSessionState<ChangeRequest[]>(CHANGES_KEY, [])
  const forRef = useCallback((ref: string) => changes.find((c) => c.ref === ref) ?? null, [changes])
  const send = useCallback((c: ChangeRequest) => setChanges((all) => [...all.filter((x) => x.ref !== c.ref), c]), [setChanges])
  const withdraw = useCallback((ref: string) => setChanges((all) => all.filter((x) => x.ref !== ref)), [setChanges])
  return { changes, forRef, send, withdraw }
}

/** Reads the pending changes once (for lists that only show a pill). Never throws. */
export function readChangeRefs(): Set<string> {
  try {
    const raw = sessionStorage.getItem(CHANGES_KEY)
    const list = raw ? (JSON.parse(raw) as ChangeRequest[]) : []
    return new Set(Array.isArray(list) ? list.map((c) => c.ref) : [])
  } catch {
    return new Set()
  }
}
