import { AnimatePresence, motion, type PanInfo } from 'motion/react'
import AiTag from '../ai/AiTag'
import Sheet from '../shell/Sheet'
import Button from '../ui/Button'
import IconButton from '../ui/IconButton'
import { flingVelocity, spring } from '../../lib/motion'
import type { TourHotspot, TourScene } from '../../data/tours'
import Sparkle from '../ai/Sparkle'

/**
 * Info hotspot sheet with "n of N" paging (Matterport Mattertags, done with text labels).
 * Each fact is marked Example; the AI set-up idea carries the AI tag and links to the space
 * page's AI set-up preview. Swipe sideways or use the arrow buttons to page.
 */
export interface HotspotSheetProps {
  open: boolean
  onClose: () => void
  items: { scene: TourScene; hotspot: TourHotspot }[]
  index: number
  onIndex: (index: number) => void
  /** Opens the space page's set-up preview (AI hotspot). */
  onOpenSetup: () => void
  reduced: boolean
}

export default function HotspotSheet({ open, onClose, items, index, onIndex, onOpenSetup, reduced }: HotspotSheetProps) {
  const item = items[index]
  if (!item) return null
  const { hotspot, scene } = item
  const ai = hotspot.kind === 'ai'
  const n = items.length
  const go = (next: number) => onIndex((next + n) % n)
  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -60 || info.velocity.x < -flingVelocity) go(index + 1)
    else if (info.offset.x > 60 || info.velocity.x > flingVelocity) go(index - 1)
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={hotspot.title ?? hotspot.label}
      hideTitle
      accessory={
        n > 1 ? (
          <span className="text-[15px] font-semibold text-slate" aria-live="polite">
            {index + 1} of {n}
          </span>
        ) : undefined
      }
      footer={
        ai ? (
          <Button variant="primary" block onClick={onOpenSetup}>
            See the set-up preview
          </Button>
        ) : undefined
      }
    >
      <div className="flex items-start gap-2">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={hotspot.id}
            className="min-w-0 flex-1 touch-pan-y"
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: -24 }}
            transition={spring.snappy}
            drag={n > 1 ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.25}
            onDragEnd={onDragEnd}
          >
            <p className="label">{scene.title}</p>
            <h3 className="mt-1 font-display text-[22px] font-semibold leading-7 text-ink">{hotspot.title ?? hotspot.label}</h3>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {ai ? <AiTag>Set-up idea</AiTag> : <span className="badge-vetted">From the listing</span>}
            </div>
            <p className="mt-3 text-[17px] leading-6 text-ink">{hotspot.text}</p>
            {ai ? (
              <p className="mt-3 text-[15px] leading-5 text-slate">
                Ideas are suggestions from a rule-based <Sparkle />. The preview is a <Sparkle /> picture, not a photo of the real space.
              </p>
            ) : (
              <p className="mt-3 text-[15px] leading-5 text-slate">The owner confirms these details before you book.</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      {n > 1 && (
        <div className="mt-5 flex items-center justify-between">
          <IconButton label="Previous" tone="tint" onClick={() => go(index - 1)}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </IconButton>
          <div className="flex gap-1.5" aria-hidden="true">
            {items.map((it, i) => (
              <span key={it.hotspot.id} className={`h-2 rounded-full transition-[width,opacity] ${i === index ? 'w-5 bg-accent' : 'w-2 bg-ink/20'}`} />
            ))}
          </div>
          <IconButton label="Next" tone="tint" onClick={() => go(index + 1)}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </IconButton>
        </div>
      )}
    </Sheet>
  )
}
