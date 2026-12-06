import { Navigate, useNavigate, useParams } from 'react-router-dom'
import AiTag from '../../components/ai/AiTag'
import { monthName, useNotOpen } from '../../components/owner/HostUi'
import DemandRadar, { RADAR_FOOTNOTE } from '../../components/owner/DemandRadar'
import { Group, OwnerPage, Row } from '../../components/owner/OwnerUi'
import { DEFAULT_HOURS, OWNER_KEYS, useOwnerMemory, type BookableHours } from '../../components/owner/ownerStore'
import { useHost } from '../../components/owner/useHost'
import { usePageChrome } from '../../components/shell/PageChrome'
import Button from '../../components/ui/Button'
import Emoji from '../../components/ui/Emoji'
import Switch from '../../components/ui/Switch'
import { SPACE_TYPE_LABEL } from '../../config/business'
import { HOST_MONTH, HOST_SPACE_ID, HOST_STATS } from '../../data/ownerDemo'
import { demandRadar } from '../../lib/demandRadar'
import { amenityEmoji } from '../../lib/emoji'
import { emptyPhotoPath } from '../../lib/photos'
import { hostBookedDays, hostSpace } from '../../lib/owner'
import { formatSAR } from '../../lib/pricing'
import { APPROVAL_LABEL, POLICY_LABEL, effectiveRules } from '../../data/spaceRules'

/**
 * Manage one listed space (/owner/spaces/:id): photos, taking bookings on or off, price (the AI
 * price step), availability, the listing's details and licences, and "View as renter".
 */
export default function SpaceManage() {
  const { id } = useParams()
  const space = hostSpace()
  usePageChrome({ title: space.name })
  const navigate = useNavigate()
  const { state, host, all, rates, dispatch } = useHost()
  const vendorRules = effectiveRules(HOST_SPACE_ID, state.vendor.ruleEdits[HOST_SPACE_ID])
  const { notice, show } = useNotOpen()
  const [hours] = useOwnerMemory<BookableHours>(OWNER_KEYS.hostHours, DEFAULT_HOURS)
  if (id !== HOST_SPACE_ID) return <Navigate to="/owner/spaces" replace state={{ back: true }} />

  const inMonth = (d: string) => d.startsWith(HOST_MONTH)
  const booked = [...hostBookedDays(all).keys()].filter(inMonth).length
  const closed = host.blockedDates.filter(inMonth).length
  const edited = host.pricePerHour !== null

  return (
    <OwnerPage className="pb-8">
      {/* Photos */}
      <section aria-label="Photos" className="pt-3">
        <ul className="flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" style={{ touchAction: 'pan-x pan-y' }}>
          {space.photos.map((p) => (
            <li key={p.n} className="relative w-[72%] shrink-0 snap-start overflow-hidden rounded-card">
              <img src={emptyPhotoPath(space, p.n)} alt={p.alt} className="aspect-[4/3] w-full object-cover" />
              <span className="absolute bottom-2 left-2 rounded-full bg-black/55 px-2.5 py-0.5 text-[13px] font-semibold text-white">{p.name}</span>
            </li>
          ))}
        </ul>
      </section>
      <div className="mt-4 flex items-start justify-between gap-3 px-4">
        <div className="min-w-0">
          <h1 className="font-display text-[24px] font-bold leading-8 text-ink">{space.name}</h1>
          <p className="text-[15px] leading-5 text-slate">
            {SPACE_TYPE_LABEL[space.type]} · {space.district}, {space.city}
          </p>
        </div>
        <span className={`mt-1 inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-bold ${host.paused ? 'bg-ink/8 text-ink' : 'bg-mint text-deep'}`}>
          <span className={`size-1.5 rounded-full ${host.paused ? 'bg-slate' : 'bg-deep'}`} aria-hidden="true" />
          {host.paused ? 'Paused' : 'Listed'}
        </span>
      </div>

      <section className="card mx-4 mt-4 px-4 py-2">
        <Switch
          checked={!host.paused}
          onChange={(on) => dispatch({ type: 'setHostPaused', paused: !on })}
          description={host.paused ? 'Hidden from search. Your confirmed bookings stay.' : 'Guests can find and request it.'}
        >
          Taking bookings
        </Switch>
      </section>

      <Group title="Price">
        <Row
          title={`${formatSAR(rates.hourly)} / hour`}
          subtitle={`${formatSAR(rates.daily)} / day${edited ? ' · your price' : ''}`}
          trailing={<AiTag>Suggest</AiTag>}
          onClick={() => navigate(`/owner/spaces/${space.id}/price`)}
          label={`Price: ${formatSAR(rates.hourly)} an hour, ${formatSAR(rates.daily)} a day. Change it, with an AI suggestion.`}
        />
      </Group>

      <Group title="Vendors and access" footer="Who may bring services into the space, and when they may arrive.">
        <Row
          title={POLICY_LABEL[vendorRules.vendorPolicy]}
          subtitle={`${APPROVAL_LABEL[vendorRules.vendorApproval]} · arrive up to ${vendorRules.access.earliestArrivalMin} min early`}
          onClick={() => navigate(`/owner/spaces/${space.id}/vendors`)}
        />
      </Group>

      <Group title="Availability" footer="No overnight stays: bookings end by midnight.">
        <Row
          title="Calendar"
          subtitle={`${monthName(HOST_MONTH)}: ${booked} booked · ${closed} closed by you`}
          onClick={() => navigate(`/owner/spaces/${space.id}/availability`)}
        />
        <Row title="Hours" subtitle={`${hours.from}–${hours.to} · ${space.saudiNeeds.soundCurfew}`} onClick={() => navigate(`/owner/spaces/${space.id}/availability`)} />
      </Group>

      <section className="mt-6 px-4" aria-labelledby="radar-title">
        <h2 id="radar-title" className="label mb-2 px-1">
          Demand near you
        </h2>
        <DemandRadar views={demandRadar(space, 4)} />
        <p className="mt-2 px-1 text-[13px] leading-[18px] text-slate">{RADAR_FOOTNOTE}</p>
      </section>

      <Group title="Photos" footer="Our team takes new photos on request, free.">
        <Row title={`${space.photos.length} photos`} subtitle="Taken by Masa7a on the visit" trailing="Manage" onClick={() => show('Photos', 'Adding or reordering photos isn’t open in the preview yet.')} />
      </Group>

      <Group title="This week">
        <div className="grid grid-cols-3 divide-x divide-line">
          {(
            [
              ['Views', String(HOST_STATS.viewsThisWeek), `+${Math.round(HOST_STATS.viewsChange * 100)}%`],
              ['Saves', String(HOST_STATS.saves), 'renters'],
              ['Rating', `${space.sampleRating} ★`, `${space.sampleReviewCount} reviews`],
            ] as const
          ).map(([label, value, sub]) => (
            <div key={label} className="px-3 py-3 text-center">
              <p className="text-[13px] text-slate">{label}</p>
              <p className="font-display text-[22px] font-bold leading-7 text-ink tabular-nums">{value}</p>
              <p className="text-[13px] text-slate">{sub}</p>
            </div>
          ))}
        </div>
      </Group>

      <Group title="Listing details">
        <Row title="Size and guests" subtitle={`${space.sizeSqm} m² · up to ${space.capacity} guests`} />
        <div className="px-4 py-3">
          <p className="font-semibold leading-6 text-ink">Amenities</p>
          <ul className="mt-2 flex flex-wrap gap-2" aria-label="Amenities">
            {space.amenities.map((a) => (
              <li key={a} className="rounded-full border border-line px-3 py-1 text-[15px] leading-5 text-ink">
                <Emoji char={amenityEmoji(a)} />
                {a}
              </li>
            ))}
          </ul>
        </div>
        <Row title="House rules" subtitle={`No overnight stays · ${space.saudiNeeds.soundCurfew}`} />
        <Row title="Edit details" onClick={() => show('Edit details', 'Editing the listing text isn’t open in the preview yet.')} />
      </Group>

      <Group title="Licences" footer={`REGA ad licence ${space.regaAdLicence ?? 'pending'}. Checked by the Masa7a team.`}>
        <div className="flex flex-wrap gap-2 px-4 py-3">
          <span className="badge-vetted">Municipal licence ✓</span>
          <span className="badge-vetted">Civil Defense ✓</span>
        </div>
      </Group>

      <div className="mt-6 px-4">
        <Button variant="secondary" block onClick={() => navigate(`/space/${space.id}`)}>
          View as renter
        </Button>
      </div>
      {notice}
    </OwnerPage>
  )
}
