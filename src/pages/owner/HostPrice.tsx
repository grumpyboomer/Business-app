import { Navigate, useParams } from 'react-router-dom'
import { useHost } from '../../components/owner/useHost'
import { useBanner } from '../../components/shell/Banner'
import { usePageChrome } from '../../components/shell/PageChrome'
import { useShell } from '../../components/shell/ShellContext'
import { HOST_SPACE_ID } from '../../data/ownerDemo'
import { hostSpace } from '../../lib/owner'
import { formatSAR } from '../../lib/pricing'
import { PriceEditor } from './PriceSuggestion'

/** Change the price of the host's listed space (/owner/spaces/:id/price): the AI price step in edit mode. */
export default function HostPrice() {
  const { id } = useParams()
  usePageChrome({ title: 'Price', tabBar: false, footer: false })
  const shell = useShell()
  const banner = useBanner()
  const { rates, dispatch } = useHost()
  if (id !== HOST_SPACE_ID) return <Navigate to="/owner/spaces" replace state={{ back: true }} />
  const space = hostSpace()
  return (
    <PriceEditor
      mode="edit"
      listing={{ name: space.name, type: space.type, city: space.city, district: space.district, sizeSqm: space.sizeSqm, pricePerHour: rates.hourly, pricePerDay: rates.daily }}
      onAccept={(pricePerHour, pricePerDay) => {
        dispatch({ type: 'setHostPrice', pricePerHour, pricePerDay })
        banner.show({ title: 'Price saved', body: `${space.name} · ${formatSAR(pricePerHour)} an hour, ${formatSAR(pricePerDay)} a day`, icon: 'check' })
        shell.goBack()
      }}
    />
  )
}
