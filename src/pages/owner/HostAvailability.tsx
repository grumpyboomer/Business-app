import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { lengthLabel, shortName, timeRange } from '../../components/owner/HostUi'
import { BottomBar } from '../../components/owner/OwnerUi'
import { OWNER_KEYS } from '../../components/owner/ownerStore'
import { useHost } from '../../components/owner/useHost'
import { usePageChrome } from '../../components/shell/PageChrome'
import { useShell } from '../../components/shell/ShellContext'
import Button from '../../components/ui/Button'
import { EVENT_TYPE_LABEL } from '../../config/business'
import { HOST_SPACE_ID } from '../../data/ownerDemo'
import { hostBookedDays, hostSpace } from '../../lib/owner'
import { AvailabilityEditor, type BookedDay } from './Availability'

/** Calendar of the host's listed space (/owner/spaces/:id/availability): his bookings, closed days and hours. */
export default function HostAvailability() {
  const { id } = useParams()
  usePageChrome({ title: 'Availability', tabBar: false, footer: false })
  const navigate = useNavigate()
  const shell = useShell()
  const { all, host, dispatch } = useHost()
  if (id !== HOST_SPACE_ID) return <Navigate to="/owner/spaces" replace state={{ back: true }} />
  const space = hostSpace()
  const booked = new Map<string, BookedDay>()
  const cache = new Map<string, BookedDay>()
  for (const [date, r] of hostBookedDays(all)) {
    const day =
      cache.get(r.id) ??
      ({
        date: r.date,
        title: EVENT_TYPE_LABEL[r.event],
        subtitle: `${shortName(r.guest.name)} · ${r.guests} guests · ${timeRange(r)}`,
        length: lengthLabel(r),
        open: () => navigate(`/owner/requests/${r.id}`),
      } satisfies BookedDay)
    cache.set(r.id, day)
    booked.set(date, day)
  }
  return (
    <AvailabilityEditor
      subtitle={`${space.name} · ${space.district}, ${space.city}`}
      blocked={host.blockedDates}
      onToggle={(date) => dispatch({ type: 'toggleHostBlocked', date })}
      booked={booked}
      hoursKey={OWNER_KEYS.hostHours}
      footer={
        <BottomBar note="Guests only see your open days and hours.">
          <Button variant="secondary" block onClick={() => shell.goBack()}>
            Done
          </Button>
        </BottomBar>
      }
    />
  )
}
