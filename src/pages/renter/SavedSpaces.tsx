import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UNDO_MS, withRemovedRow, type RemovedRow } from '../../components/discover/savedList'
import SpaceImage from '../../components/SpaceImage'
import { usePageChrome } from '../../components/shell/PageChrome'
import { useReduceMotion } from '../../components/shell/ReduceMotion'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import { SPACE_TYPE_LABEL } from '../../config/business'
import { getSpace } from '../../data/spaces'
import { isLicensed } from '../../lib/licences'
import { spring } from '../../lib/motion'
import { formatSAR } from '../../lib/pricing'
import { useJourney } from '../../state/JourneyContext'
import Icon from '../../components/ui/Icon'

/**
 * /account/saved: the spaces the renter saved with the heart (state.shortlist), newest first.
 * Tap a row to open the space; the heart removes it and leaves "Removed {name} · Undo" in its place
 * for 5 s (benchmark R6). Undo saves it again (it comes back at the top, as the newest save).
 * Empty: the shared EmptyState with a way back to Explore.
 */
export default function SavedSpaces() {
  usePageChrome({ title: 'Saved spaces' })
  const navigate = useNavigate()
  const reduced = useReduceMotion()
  const { state, dispatch } = useJourney()
  const spaces = [...state.shortlist].reverse().map(getSpace).filter((s) => s !== undefined)
  const [removed, setRemoved] = useState<RemovedRow | null>(null)

  // The Undo row goes after 5 s; leaving the page drops it too (the space stays removed).
  useEffect(() => {
    if (!removed) return
    const t = window.setTimeout(() => setRemoved(null), UNDO_MS)
    return () => window.clearTimeout(t)
  }, [removed])

  const remove = (id: string, name: string, at: number) => {
    dispatch({ type: 'toggleShortlist', spaceId: id })
    setRemoved({ id, name, at })
  }
  const undo = () => {
    if (!removed) return
    if (!state.shortlist.includes(removed.id)) dispatch({ type: 'toggleShortlist', spaceId: removed.id })
    setRemoved(null)
  }

  const rows = withRemovedRow(spaces, removed)

  return (
    <section className="px-4 pb-6 pt-3">
      {rows.length === 0 ? (
        <EmptyState
          emoji="empty.saved"
          className="mt-6"
          title="No saved spaces yet"
          body="Tap the heart on any space to keep it here while you plan."
          action={
            <Button variant="primary" className="px-6" onClick={() => navigate('/', { state: { tab: true } })}>
              Explore spaces
            </Button>
          }
        />
      ) : (
        <>
          <p className="text-[15px] text-slate">
            {spaces.length} saved {spaces.length === 1 ? 'space' : 'spaces'} · tap the heart to remove one
          </p>
          <ul className="mt-3 space-y-3">
            <AnimatePresence initial={false}>
              {rows.map((r) =>
                r.kind === 'removed' ? (
                  <motion.li
                    key={`removed-${r.removed.id}`}
                    layout={!reduced}
                    initial={reduced ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={reduced ? undefined : { opacity: 0, transition: { duration: 0.2 } }}
                    transition={spring.smooth}
                    className="flex min-h-14 items-center gap-3 rounded-card border border-dashed border-line px-4"
                  >
                    <p role="status" className="min-w-0 flex-1 text-[15px] text-ink">
                      Removed <span className="font-semibold">{r.removed.name}</span>
                    </p>
                    <button type="button" onClick={undo} className="focus-ring -mr-2 min-h-11 shrink-0 rounded-full px-3 text-[15px] font-semibold text-accent">
                      Undo
                    </button>
                  </motion.li>
                ) : (
                  <motion.li
                    key={r.space.id}
                    layout={!reduced}
                    exit={reduced ? undefined : { opacity: 0, x: -40 }}
                    transition={spring.smooth}
                    className="relative"
                  >
                    <Link to={`/space/${r.space.id}`} className="focus-ring pressable flex gap-3 overflow-hidden rounded-card border border-line bg-white pr-12">
                      <div className="w-28 shrink-0 self-stretch overflow-hidden">
                        <SpaceImage space={r.space} kind="empty" compact className="h-full min-h-24 w-full" />
                      </div>
                      <div className="min-w-0 flex-1 py-2.5">
                        <p className="label">{SPACE_TYPE_LABEL[r.space.type]}</p>
                        <p className="truncate text-[17px] font-semibold text-ink">{r.space.name}</p>
                        <p className="text-[14px] text-slate">
                          {r.space.city} · up to {r.space.capacity}
                        </p>
                        <p className="text-[14px] text-slate">
                          {isLicensed(r.space) ? (
                            <>
                              <span className="font-semibold tabular-nums text-ink">{formatSAR(r.space.pricePerHour)}</span> / hour
                            </>
                          ) : (
                            'Licence being checked'
                          )}
                        </p>
                      </div>
                    </Link>
                    <button
                      type="button"
                      aria-label={`Remove ${r.space.name} from saved`}
                      onClick={() => remove(r.space.id, r.space.name, spaces.findIndex((x) => x.id === r.space.id))}
                      className="focus-ring pressable absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-accent"
                    >
                      <Icon name="heart" fill size={20} className="text-accent" />
                    </button>
                  </motion.li>
                ),
              )}
            </AnimatePresence>
          </ul>
        </>
      )}
    </section>
  )
}
