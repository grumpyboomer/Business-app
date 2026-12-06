import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { EVENT_TYPE_LABEL, type EventType } from '../../config/business'
import { fitCount, type Match } from '../../lib/match'
import { heroShot, withArticle } from '../../lib/photos'
import { formatSAR } from '../../lib/pricing'
import AiTag from '../ai/AiTag'
import Sparkle from '../ai/Sparkle'
import SpaceImage from '../SpaceImage'
import { useReduceMotion } from '../shell/ReduceMotion'
import Button from '../ui/Button'
import IconButton from '../ui/IconButton'
import MatchRing from './MatchRing'
import { TourChip } from '../LookAround'
import Icon from '../ui/Icon'

/**
 * One match in the paged deck (DECISION-BRIEF §3 b5): a 4:5 photo that reveals the AI set-up
 * preview after 2 s (watermarked, labelled), the Example badge, the 4-segment ring, "Fits n of m",
 * the price against the budget and the top reason. Why this space · Save · Book.
 * At most 3 overlays on the photo (benchmark P1-5): the ring top-right, the tour360 track's TourChip
 * (360°) top-left, and one toggle bottom-left whose label carries the honesty text while the AI
 * set-up preview shows ("Set-up preview · not a photo"), so the image's own mark is off here.
 *
 * Shared-photo morph (OWNERSHIP.md): the photo is a motion element with
 * layoutId="space-photo-<id>"; opening pushes with { state: { morph: true } }.
 */
const PREVIEW_AFTER_MS = 2000

export default function MatchCard({
  match,
  index,
  total,
  active,
  eventType,
  saved,
  primary,
  onOpen,
  onWhy,
  onSave,
  onBook,
}: {
  match: Match
  index: number
  total: number
  /** The card in view: it reveals its preview and fills its ring. */
  active: boolean
  eventType: EventType | null
  /** In the renter's Saved list. */
  saved: boolean
  /** Draw Book as the screen's one Aurora button (only the card in view). */
  primary: boolean
  onOpen: () => void
  onWhy: () => void
  onSave: () => void
  onBook: () => void
}) {
  const { space } = match
  const reduced = useReduceMotion()
  const shot = heroShot(space, eventType)
  const [preview, setPreview] = useState(false)
  const [seen, setSeen] = useState(active)
  const manual = useRef(false)

  useEffect(() => {
    if (!active) return
    setSeen(true)
    if (manual.current || !shot.event) return
    const t = setTimeout(() => !manual.current && setPreview(true), PREVIEW_AFTER_MS)
    return () => clearTimeout(t)
  }, [active, shot.event])

  const fit = fitCount(match)
  const duration = match.unit === 'day' ? '1 day' : `${match.quantity} hours`
  const budgetNote = match.withinBudget === true ? 'Within budget' : match.withinBudget === false ? match.criteria[3].label : null
  const shownEvent = shot.event && eventType && shot.event !== eventType ? ` for ${withArticle(EVENT_TYPE_LABEL[shot.event].toLowerCase())}` : ''
  const topReason = match.criteria[0].met ? match.reasons[0] : match.space.highlights[0]

  return (
    <article
      aria-roledescription="slide"
      aria-label={`Match ${index + 1} of ${total}: ${space.name}`}
      className="card flex h-full flex-col overflow-hidden"
      style={{ containerType: 'inline-size' }}
    >
      <div className="relative">
        <motion.div
          layoutId={`space-photo-${space.id}`}
          // Shorter on short phones, so the Book row stays above the fold at 375 × 667 (P1-6).
          className="relative h-[min(125cqw,37svh)] overflow-hidden bg-deep [@media(max-height:700px)]:h-[min(100cqw,27svh)]"
          style={{ borderRadius: 0 }}
        >
          <SpaceImage space={space} kind="empty" angle={shot.angle} className="absolute inset-0 h-full w-full" lazy={index > 1} />
          <AnimatePresence initial={false}>
            {preview && shot.event && (
              <motion.div
                key="preview"
                className="absolute inset-0"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0.15 : 0.5, ease: 'easeInOut' }}
              >
                <SpaceImage space={space} kind="preview" angle={shot.angle} event={shot.event} mark={false} className="absolute inset-0 h-full w-full" />
              </motion.div>
            )}
          </AnimatePresence>
          <button
            type="button"
            onClick={onOpen}
            aria-label={`Open ${space.name}`}
            className="focus-ring absolute inset-0 z-[1] outline-offset-[-4px]"
          />
        </motion.div>
        <MatchRing criteria={match.criteria} play={seen} tone="glass" className="pointer-events-none absolute end-3 top-3 z-[2]" />
        <div className="absolute start-3 top-3 z-[2]">
          <TourChip space={space} />
        </div>
        {shot.event && (
          <button
            type="button"
            onClick={() => {
              manual.current = true
              setPreview((p) => !p)
            }}
            aria-pressed={preview}
            aria-label={preview ? 'Set-up preview, not a photo. Show it empty' : undefined}
            className="focus-ring pressable d-photo-chip absolute bottom-3 start-3 z-[2] min-h-9 max-w-[calc(100%-24px)]"
          >
            {preview ? (
              <>
                <span className="ai-tag shrink-0" aria-hidden="true">
                  <Sparkle label={null} />
                </span>
                <span className="truncate">Set-up preview · not a photo</span>
              </>
            ) : (
              `See it set up${shownEvent}`
            )}
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h2 className="font-display text-[22px] font-semibold leading-7 text-ink">{space.name}</h2>
        <p className="text-[15px] text-slate">
          {space.district} · {space.city}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          <AiTag>
            <span className="text-[15px] font-semibold text-ink">{fit.asked ? `Fits ${fit.met} of ${fit.asked}` : 'No details to check yet'}</span>
          </AiTag>
        </div>
        <p className="mt-2 text-[15px] leading-5 text-ink">
          <span className="font-display text-[19px] font-semibold tabular-nums">{formatSAR(match.total)}</span>
          <span className="text-slate"> · {duration} incl. service fee</span>
          {budgetNote && <span className={match.withinBudget ? 'font-semibold text-accent' : 'font-semibold text-ink'}> · {budgetNote}</span>}
        </p>
        <p className="mt-1.5 flex gap-2 text-[15px] leading-5 text-ink">
          <span aria-hidden="true" className="text-accent">✓</span>
          <span className="first-letter:uppercase [@media(max-height:700px)]:line-clamp-1">{topReason}</span>
        </p>
        <div className="mt-auto flex items-center gap-1.5 pt-4">
          <Button variant="secondary" onClick={onWhy} className="min-w-0 whitespace-nowrap px-3! text-[15px]">
            Why this space
          </Button>
          <IconButton
            label={saved ? `Remove ${space.name} from saved` : `Save ${space.name}`}
            aria-pressed={saved}
            onClick={onSave}
            tone="tint"
          >
            <Icon name="heart" fill={saved} size={22} className="text-accent" />
          </IconButton>
          <Button variant={primary ? 'primary' : 'secondary'} onClick={onBook} className="ml-auto shrink-0 px-4!">
            Book
          </Button>
        </div>
      </div>
    </article>
  )
}
