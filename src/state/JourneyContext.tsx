import { createContext, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from 'react'
import { journeyReducer, loadJourney, saveJourney, type JourneyAction, type JourneyState, type StorageLike } from '../lib/journey'

/**
 * One small context for the renter journey. All logic lives in lib/journey.ts;
 * this file only connects it to React and sessionStorage.
 */

interface JourneyContextValue {
  state: JourneyState
  dispatch: Dispatch<JourneyAction>
}

const JourneyContext = createContext<JourneyContextValue | null>(null)

/** sessionStorage, or undefined where the browser blocks it. */
function sessionStore(): StorageLike | undefined {
  try {
    return window.sessionStorage
  } catch {
    return undefined
  }
}

export function JourneyProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(journeyReducer, undefined, () => loadJourney(sessionStore()))
  useEffect(() => saveJourney(sessionStore(), state), [state])
  const value = useMemo(() => ({ state, dispatch }), [state])
  return <JourneyContext value={value}>{children}</JourneyContext>
}

export function useJourney(): JourneyContextValue {
  const value = useContext(JourneyContext)
  if (!value) throw new Error('useJourney must be used inside <JourneyProvider>')
  return value
}
