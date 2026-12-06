import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ActionIcon } from '../../components/owner/HostUi'
import { OwnerPage } from '../../components/owner/OwnerUi'
import { hasOwnerMemory, LIST_STEPS, listingProgress, loadListDraft, OWNER_KEYS } from '../../components/owner/ownerStore'
import { useHost } from '../../components/owner/useHost'
import LargeTitle from '../../components/shell/LargeTitle'
import { NavBarAction, usePageChrome } from '../../components/shell/PageChrome'
import Button from '../../components/ui/Button'
import IconButton from '../../components/ui/IconButton'
import StatusPill from '../../components/ui/StatusPill'
import { SPACE_TYPE_LABEL } from '../../config/business'
import { HOST_STATS } from '../../data/ownerDemo'
import { emptyPhotoPath } from '../../lib/photos'
import { hostSpace, requestsIn } from '../../lib/owner'
import { formatSAR } from '../../lib/pricing'

/**
 * Spaces tab (/owner/spaces): the host's listed space (tap to manage it), a space he is still
 * listing or has just put live, and "Add a space", which starts the List → Price → Availability →
 * Verify flow. A listing left half-way (even before the last question) shows as a draft card that
 * resumes where the owner stopped (WP-9).
 */
export default function OwnerSpaces() {
  usePageChrome({ title: 'Spaces' })
  const navigate = useNavigate()
  const { state, all, host, rates } = useHost()
  const space = hostSpace()
  const upcoming = requestsIn(all, 'upcoming').length
  const pending = requestsIn(all, 'pending').length
  const live = state.listing && state.ownerLive ? state.listing : null
  // What is in progress: a half-done draft (step 1, at its question), else the sent listing's step.
  const [listDraft] = useState(() => loadListDraft())
  const progress = listingProgress({ draft: listDraft, listing: state.listing, live: state.ownerLive, hoursSaved: hasOwnerMemory(OWNER_KEYS.hours) })
  const inProgress = progress?.question && listDraft
    ? { name: listDraft.name, type: listDraft.type, size: listDraft.size, city: listDraft.city }
    : progress && state.listing
      ? { name: state.listing.name, type: state.listing.type, size: state.listing.sizeSqm, city: state.listing.city }
      : null
  const nameOf = (d: { name: string; type: keyof typeof SPACE_TYPE_LABEL | null }) => d.name || (d.type ? `Your ${SPACE_TYPE_LABEL[d.type].toLowerCase()}` : 'Your new space')
  const draftStep = progress?.step ?? 0
  const addSpace = () => navigate('/owner/list')

  return (
    <section className="pb-8">
      <NavBarAction>
        <IconButton label="Add a space" onClick={addSpace}>
          <ActionIcon name="plus" />
        </IconButton>
      </NavBarAction>
      <LargeTitle>Spaces</LargeTitle>
      <OwnerPage>
        <p className="px-4 text-[17px] leading-6 text-slate">
          {live ? '2 spaces' : '1 space'} on Masa7a · {upcoming} bookings coming up
        </p>

        {/* The listed space */}
        <button
          type="button"
          onClick={() => navigate(`/owner/spaces/${space.id}`)}
          className="card focus-ring pressable mx-4 mt-4 block w-[calc(100%-2rem)] overflow-hidden text-left"
          aria-label={`${space.name}, ${host.paused ? 'paused' : 'listed'}. Manage it.`}
        >
          <div className="relative">
            <img src={emptyPhotoPath(space, space.heroAngle ?? 1)} alt="" className="aspect-[16/9] w-full object-cover" />
            <span
              className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-bold ${host.paused ? 'bg-white text-ink' : 'bg-mint text-deep'}`}
            >
              <span className={`size-1.5 rounded-full ${host.paused ? 'bg-slate' : 'bg-deep'}`} aria-hidden="true" />
              {host.paused ? 'Paused' : 'Listed'}
            </span>
          </div>
          <div className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-[20px] font-bold leading-7 text-ink">{space.name}</h2>
                <p className="text-[15px] leading-5 text-slate">
                  {SPACE_TYPE_LABEL[space.type]} · {space.district}, {space.city}
                </p>
              </div>
              <p className="shrink-0 text-right">
                <span className="block font-display text-[20px] font-bold leading-7 text-ink tabular-nums">{formatSAR(rates.hourly)}</span>
                <span className="block text-[13px] text-slate">per hour</span>
              </p>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3">
              <div>
                <dt className="text-[13px] text-slate">Rating</dt>
                <dd className="text-[17px] font-semibold text-ink tabular-nums">
                  {space.sampleRating} ★ <span className="text-[13px] font-normal text-slate">({space.sampleReviewCount})</span>
                </dd>
              </div>
              <div>
                <dt className="text-[13px] text-slate">Views this week</dt>
                <dd className="text-[17px] font-semibold text-ink tabular-nums">{HOST_STATS.viewsThisWeek}</dd>
              </div>
              <div>
                <dt className="text-[13px] text-slate">Requests</dt>
                <dd className="text-[17px] font-semibold text-ink tabular-nums">{pending} new</dd>
              </div>
            </dl>
          </div>
        </button>

        {/* A space just put live */}
        {live && (
          <section className="card mx-4 mt-4 overflow-hidden" aria-label={nameOf(live)}>
            <SpaceSummary
              pill={<StatusPill status="listed" />}
              name={nameOf(live)}
              detail={`${SPACE_TYPE_LABEL[live.type]} · ${live.sizeSqm} m² · ${live.city}`}
            />
            <p className="border-t border-line px-4 py-3 text-[15px] leading-5 text-slate">
              {live.pricePerHour ? `${formatSAR(live.pricePerHour)} / hour · ` : ''}Our team visits this week to take photos.
            </p>
          </section>
        )}

        {/* A space still being listed: resume where the owner stopped */}
        {progress && inProgress && (
          <section className="card mx-4 mt-4 overflow-hidden" aria-label={`${nameOf(inProgress)}, draft`}>
            <SpaceSummary
              pill={<StatusPill status="draft" label={progress.question ? `Draft · question ${progress.question} of ${LIST_STEPS}` : `Draft · step ${draftStep} of 4`} />}
              name={nameOf(inProgress)}
              detail={[inProgress.type ? SPACE_TYPE_LABEL[inProgress.type] : 'Type not picked yet', `${inProgress.size} m²`, inProgress.city].filter(Boolean).join(' · ')}
            />
            <div className="border-t border-line p-3">
              <div className="mb-3 flex gap-1.5 px-1" aria-hidden="true">
                {[1, 2, 3, 4].map((n) => (
                  <span key={n} className={`h-1 flex-1 rounded-full ${n < draftStep ? 'bg-accent' : 'bg-line'}`} />
                ))}
              </div>
              <Button variant="secondary" block onClick={() => navigate(progress.to)}>
                Continue listing
              </Button>
            </div>
          </section>
        )}

        <div className="mt-6 px-4">
          <Button variant={progress ? 'ghost' : 'primary'} block className="justify-center" onClick={addSpace}>
            <ActionIcon name="plus" />
            Add a space
          </Button>
          <p className="mt-2 text-center text-[13px] leading-[18px] text-slate">Free to list. You pay a commission only when a booking happens.</p>
        </div>
      </OwnerPage>
    </section>
  )
}

/** Icon, status pill, name and one line of detail for a space on this tab. */
function SpaceSummary({ pill, name, detail }: { pill: ReactNode; name: string; detail: string }) {
  return (
    <div className="flex gap-3 p-4">
      <span className="grid size-16 shrink-0 place-items-center rounded-[12px] bg-mint-tint text-ink" aria-hidden="true">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M3 10.5 12 4l9 6.5V20H3v-9.5ZM9 20v-6h6v6" />
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        {pill}
        <h2 className="mt-1 truncate text-[17px] font-semibold leading-6 text-ink">{name}</h2>
        <p className="text-[15px] leading-5 text-slate">{detail}</p>
      </div>
    </div>
  )
}
