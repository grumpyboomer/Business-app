import { Navigate } from 'react-router-dom'
import { useJourney } from '../../state/JourneyContext'

/**
 * /confirmation is kept for old links and the deck: it opens the newest pass at
 * /bookings/:ref (the seeded booking if nothing was booked yet).
 */
export default function Confirmation() {
  const { state } = useJourney()
  const ref = state.confirmed?.reference ?? state.bookings[0]?.reference
  return <Navigate to={ref ? `/bookings/${ref}` : '/bookings'} replace />
}
