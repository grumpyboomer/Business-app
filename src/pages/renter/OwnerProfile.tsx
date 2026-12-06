import { Link, useNavigate, useParams } from 'react-router-dom'
import Avatar from '../../components/Avatar'
import { useAskSheet } from '../../components/chat/AskSheet'
import { replyShort } from '../../components/discover/savedList'
import SpaceImage from '../../components/SpaceImage'
import { usePageChrome } from '../../components/shell/PageChrome'
import Button from '../../components/ui/Button'
import Emoji from '../../components/ui/Emoji'
import EmptyState from '../../components/ui/EmptyState'
import { SPACE_TYPE_LABEL } from '../../config/business'
import { firstName, ownerById } from '../../data/owners'
import { getSpace } from '../../data/spaces'
import { ACCESS_EMOJI } from '../../lib/emoji'
import { isLicensed } from '../../lib/licences'
import { formatSAR } from '../../lib/pricing'

/**
 * /owners/:id: the owner's public profile (4 Dec, Baraa): picture, name, how long they have
 * hosted, how fast they reply, a line from them, and every space they list.
 * Benchmark R6: an unknown id shows "We couldn't find that host" (no silent redirect), the reply
 * time is a 4th stat, and "Ask about a space" opens the Ask sheet with a space picker (CH-E). The rating counts licensed
 * spaces only; spaces still being checked show "Licence being checked" instead of stars.
 */
export default function OwnerProfile() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const owner = ownerById(id)
  const ask = useAskSheet()
  usePageChrome({ title: owner ? owner.name : 'Host not found' })
  if (!owner) {
    return (
      <section className="px-4 pt-6">
        <EmptyState
          emoji="empty.search"
          title="We couldn’t find that host"
          body="The link may be old. Every host’s spaces are on Explore."
          action={
            <Button variant="primary" className="px-6" onClick={() => navigate('/', { state: { tab: true } })}>
              Back to Explore
            </Button>
          }
        />
      </section>
    )
  }
  const spaces = owner.spaceIds.map(getSpace).filter((s) => s !== undefined)
  const rated = spaces.filter(isLicensed)
  const rating = rated.length ? rated.reduce((n, s) => n + s.sampleRating, 0) / rated.length : null
  const years = Math.max(1, 2026 - owner.since)

  return (
    <article className="pb-8">
      <header className="flex flex-col items-center px-4 pt-4 text-center">
        <Avatar seed={owner.id} gender={owner.gender} name={owner.name} size={104} />
        <h1 className="mt-3 font-display text-[28px] font-bold leading-9 text-ink">{owner.name}</h1>
        <p className="mt-1 flex items-center gap-2 text-[15px] text-slate">Owner since {owner.since}</p>
      </header>

      <dl className="mx-4 mt-5 grid grid-cols-4 divide-x divide-line rounded-card border border-line bg-white py-3 text-center">
        <div className="min-w-0 px-1">
          <dt className="sr-only">Spaces</dt>
          <dd className="font-display text-[22px] font-bold leading-8 tabular-nums text-ink">{spaces.length}</dd>
          <dd className="whitespace-nowrap text-[13px] text-slate">{spaces.length === 1 ? 'space' : 'spaces'}</dd>
        </div>
        <div className="min-w-0 px-1">
          <dt className="sr-only">Rating</dt>
          <dd className="font-display text-[22px] font-bold leading-8 tabular-nums text-ink">{rating ? rating.toFixed(1) : 'New'}</dd>
          <dd className="whitespace-nowrap text-[13px] text-slate">{rating ? '★ rating' : 'host'}</dd>
        </div>
        <div className="min-w-0 px-1">
          <dt className="sr-only">Hosting</dt>
          <dd className="font-display text-[22px] font-bold leading-8 tabular-nums text-ink">{years}</dd>
          <dd className="whitespace-nowrap text-[13px] text-slate">{years === 1 ? 'year' : 'years'}</dd>
        </div>
        <div className="min-w-0 px-1">
          <dt className="sr-only">Reply time</dt>
          <dd className="whitespace-nowrap font-display text-[22px] font-bold leading-8 tabular-nums text-ink">{replyShort(owner.responds)}</dd>
          <dd className="whitespace-nowrap text-[13px] text-slate">reply time</dd>
        </div>
      </dl>

      <section className="mx-4 mt-4 rounded-card border border-line bg-white p-4" aria-label={`About ${firstName(owner)}`}>
        <p className="text-[16px] leading-6 text-ink">“{owner.bio}”</p>
        <p className="mt-2 text-[14px] text-slate">{owner.responds}</p>
      </section>

      <div className="mx-4 mt-3">
        <Button variant="secondary" block disabled={spaces.length === 0} onClick={() => spaces[0] && ask.open({ kind: 'host', spaceId: (rated[0] ?? spaces[0]).id, spaceIds: spaces.map((s) => s.id) })}>
          <Emoji char={ACCESS_EMOJI.message} />
          Ask about a space
        </Button>
        <p className="mt-2 text-[14px] leading-5 text-slate">Free to ask. Nothing is booked or paid until you send a request.</p>
      </div>
      {ask.sheet}

      <h2 className="mt-8 px-4 font-display text-[22px] font-bold text-ink">Spaces by {firstName(owner)}</h2>
      <ul className="mt-3 space-y-3 px-4">
        {spaces.map((s) => (
          <li key={s.id}>
            <Link to={`/space/${s.id}`} className="focus-ring pressable flex gap-3 overflow-hidden rounded-card border border-line bg-white">
              <div className="relative h-24 w-28 shrink-0 overflow-hidden">
                <SpaceImage space={s} kind="empty" compact className="h-full w-full" />
              </div>
              <div className="min-w-0 flex-1 py-2.5 pr-3">
                <p className="label truncate">{SPACE_TYPE_LABEL[s.type]} · {s.district}</p>
                <p className="truncate text-[17px] font-semibold text-ink">{s.name}</p>
                <p className="mt-0.5 text-[14px] text-slate">
                  {isLicensed(s) ? (
                    <>
                      <span className="font-semibold tabular-nums text-ink">{formatSAR(s.pricePerHour)}</span> / hour · ★ {s.sampleRating.toFixed(1)}
                    </>
                  ) : (
                    'Licence being checked'
                  )}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </article>
  )
}
