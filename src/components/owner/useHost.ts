import { useMemo } from 'react'
import { hostRates, hostRequests } from '../../lib/owner'
import { useJourney } from '../../state/JourneyContext'

/** The demo host's requests (with his answers applied) and current rates, from the journey. */
export function useHost() {
  const { state, dispatch } = useJourney()
  const liveEvent = state.brief?.eventType ?? null
  const all = useMemo(() => hostRequests(state.host, state.bookings, liveEvent), [state.host, state.bookings, liveEvent])
  const rates = hostRates(state.host)
  return { state, dispatch, host: state.host, all, rates }
}
